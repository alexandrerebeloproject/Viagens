import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, defaultProfile } from './db'
import { apagarRoteiro, guardarRoteiro, pernas, totaisRoteiro, validarEtapas, type EtapaForm } from './roteiro'
import { hashInputs } from './llm/hash'
import type { ConnectionsData } from './schemas/connections'
import { useGeneration } from '@/store/generationStore'
import { useSettings } from '@/store/settingsStore'

const run = vi.hoisted(() => ({ fn: vi.fn() }))
vi.mock('@/lib/llm/runModule', () => ({ runModule: run.fn }))
vi.mock('@/lib/llm', () => ({ createProvider: () => ({}) }))

const e = (id: string, cidade: string, diaInicio: number, diaFim: number): EtapaForm => ({ id, cidade, diaInicio, diaFim })
const dados = { titulo: 'Itália', origem: 'Lisboa', dataInicio: '2026-06-01', dataFim: '2026-06-09', flexivel: false, moeda: 'EUR', perfil: defaultProfile, regresso: true }
const etapas = [e('a', 'Milão', 1, 3), e('b', 'Veneza', 3, 5), e('c', 'Como', 5, 9)]

beforeEach(async () => { await db.trips.clear(); await db.ficheiros.clear(); useGeneration.setState({ modulos: {}, planos: {}, roteiros: {} }); run.fn.mockReset() })

describe('validarEtapas', () => {
  it('aceita o exemplo Milão 1–3, Veneza 3–5, Como 5–9 em 9 dias', () => expect(validarEtapas(etapas, 9)).toBe(''))
  it('aceita começar no dia seguinte', () => expect(validarEtapas([e('a', 'A', 1, 3), e('b', 'B', 4, 9)], 9)).toBe(''))
  it('rejeita buracos, sobreposições grandes, fim errado e uma só cidade', () => {
    expect(validarEtapas([e('a', 'A', 1, 3), e('b', 'B', 5, 9)], 9)).toMatch(/B deve começar/)
    expect(validarEtapas([e('a', 'A', 1, 5), e('b', 'B', 3, 9)], 9)).toMatch(/B deve começar/)
    expect(validarEtapas([e('a', 'A', 1, 3), e('b', 'B', 3, 8)], 9)).toMatch(/dia 9/)
    expect(validarEtapas([e('a', 'A', 1, 3), e('b', 'B', 3, 12)], 9)).toMatch(/só tem 9/)
    expect(validarEtapas([e('a', 'A', 1, 9)], 9)).toMatch(/pelo menos duas/)
    expect(validarEtapas([e('a', 'A', 1, 3), e('b', '', 3, 9)], 9)).toMatch(/Falta/)
  })
})

describe('roteiro', () => {
  it('cria o roteiro e uma viagem por cidade com datas e origens encadeadas', async () => {
    const pai = await guardarRoteiro(dados, etapas)
    expect(pai.destino).toBe('Milão → Veneza → Como')
    const filhas = await db.trips.filter((t) => t.filhaDe === pai.id).toArray()
    const por = Object.fromEntries(filhas.map((f) => [f.destino, f]))
    expect([por['Milão'].origem, por['Veneza'].origem, por['Como'].origem]).toEqual(['Lisboa', 'Milão', 'Veneza'])
    expect([por['Milão'].dataInicio, por['Milão'].dataFim]).toEqual(['2026-06-01', '2026-06-03'])
    expect([por['Veneza'].dataInicio, por['Veneza'].dataFim]).toEqual(['2026-06-03', '2026-06-05'])
    expect([por['Como'].dataInicio, por['Como'].dataFim]).toEqual(['2026-06-05', '2026-06-09'])
    expect(pernas(pai).map((p) => `${p.de}>${p.para}@${p.dia}`)).toEqual(['Lisboa>Milão@1', 'Milão>Veneza@3', 'Veneza>Como@5', 'Como>Lisboa@9'])
  })

  it('editar mantém as viagens (e o que têm), atualiza datas e remove cidades retiradas', async () => {
    const pai = await guardarRoteiro(dados, etapas)
    const milao = pai.etapas![0].tripId
    await db.trips.update(milao, { notes: 'meu' })
    await guardarRoteiro({ ...dados, dataInicio: '2026-07-01', dataFim: '2026-07-07' }, [e('a', 'Milão', 1, 3), e('b', 'Veneza', 3, 7)], pai)
    const m = (await db.trips.get(milao))!
    expect(m.notes).toBe('meu'); expect(m.dataInicio).toBe('2026-07-01')
    expect(await db.trips.filter((t) => t.filhaDe === pai.id).count()).toBe(2)
    await apagarRoteiro((await db.trips.get(pai.id))!)
    expect(await db.trips.count()).toBe(0)
  })

  it('mudar as cidades ou dias torna as ligações desatualizadas', async () => {
    const pai = await guardarRoteiro(dados, etapas)
    const h = hashInputs(pai)
    expect(hashInputs({ ...pai, etapas: pai.etapas!.map((x) => ({ ...x, diaFim: x.diaFim + 0 })) })).toBe(h)
    expect(hashInputs({ ...pai, etapas: pai.etapas!.slice(0, 2) })).not.toBe(h)
  })

  it('totais: soma o orçamento das cidades e as ligações recomendadas × viajantes', async () => {
    const pai = await guardarRoteiro(dados, etapas.slice(0, 2).map((x, i) => (i === 1 ? { ...x, diaFim: 9 } : x)))
    const mod = (data: unknown) => ({ data, sources: [], generatedAt: 'x', model: 'm', inputsHash: 'h' })
    const filhas = await db.trips.filter((t) => t.filhaDe === pai.id).toArray()
    const budget = { categorias: [{ categoria: 'Tudo', economico: { valor: 50 }, intermedio: { valor: 100 } }], imprevistosPct: 0 }
    const comBudget = filhas.map((f) => ({ ...f, modules: { budget: mod(budget) } })) as never
    const con: ConnectionsData = { pernas: [{ de: 'Lisboa', para: 'Milão', opcoes: [{ modo: 'aviao', disponivel: true, duracaoHoras: 3, precoPorPessoa: { min: 40, max: 60, moeda: 'EUR' }, operadores: [], vantagens: [], desvantagens: [] }], maisBarata: 'aviao', maisRapida: 'aviao', recomendada: 'aviao', porque: 'x' }] }
    const t = totaisRoteiro({ ...pai, modules: { connections: mod(con) } }, comBudget)
    expect(t).toMatchObject({ somaCidades: 200, ligacoes: 100, total: 300 })
  })
})

describe('gerarRoteiro', () => {
  it('gera cada cidade por ordem e depois as ligações', async () => {
    useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
    const pai = await guardarRoteiro(dados, etapas.slice(0, 2).map((x, i) => (i === 1 ? { ...x, diaFim: 9 } : x)))
    const vistos: string[] = []
    run.fn.mockImplementation(async (def: { key: string }, t: { destino: string }) => { vistos.push(`${t.destino}:${def.key}`); return { data: {}, sources: [], generatedAt: 'x', model: 'm', inputsHash: 'h' } })
    await useGeneration.getState().gerarRoteiro(pai, { pauseMs: 0 })
    expect(vistos).toHaveLength(17)
    expect(vistos[0]).toBe('Milão:overview'); expect(vistos[8]).toBe('Veneza:overview'); expect(vistos[16]).toMatch(/connections/)
    expect((await db.trips.get(pai.id))!.modules.connections).toBeTruthy()
  })
})
