import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checklistNova, contactosNovos, documentosDoPlaneador, reservasNovas } from './conciergeActions'
import { agruparPorData, documentosUrgentes, eventosCalendario, gastoPorCategoria, gastoPorDia, kpis, marcadores, previsaoAplicavel } from './dashboard'
import { createTripObject, db, defaultProfile, patchTrip, saveTrip } from './db'
import { buildIcs } from './export/ics'
import { buildFullPdf } from './export/pdfFull'
import { buildPowerBiWorkbook, buildPowerBiZip, tabelaParaCsv, tabelasPowerBi } from './export/powerbi'
import { hashInputs } from './llm/hash'
import { PASSOS, planearTudo, progressoInicial, type Progresso } from './orchestrator'
import { modulosEmFalta } from './orchestratorView'
import type { ModuleKey, Trip } from './types'
import { budgetRoma, conciergeRoma, experiencesRoma, hotelsRoma, itineraryRoma, overviewRoma, transportRoma } from '@/test/fixtures/roma'
import type { OverviewData } from './schemas/overview'

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-02', orcamentoTotal: 1500 })
const ov: OverviewData = { ...overviewRoma, extras: { destino: { nome: 'Roma', lat: 41.9, lon: 12.5 }, atracoes: [{ nome: 'Coliseu', lat: 41.89, lon: 12.49 }], clima: [] } }
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({ ...t, modules: { ...t.modules, [key]: { data, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } } })
const cheia = (): Trip => {
  let t = base
  for (const [k, d] of [['overview', ov], ['hotels', hotelsRoma], ['transport', transportRoma], ['experiences', experiencesRoma], ['itinerary', itineraryRoma], ['budget', budgetRoma], ['concierge', conciergeRoma]] as [ModuleKey, unknown][]) t = mod(t, k, d)
  return { ...t, bookings: [{ id: 'b1', tipo: 'hotel', descricao: 'Hotel Família', data: '2026-05-01', hora: '15:00', estado: 'reservado', preco: 300, moeda: 'EUR' }, { id: 'b2', tipo: 'voo', descricao: 'Voo TAP', data: '2026-05-01', estado: 'por_reservar' }], checklist: [{ id: 'c1', categoria: 'documentos', texto: 'Passaporte válido', feito: false, prazo: '2026-05-10' }], contactos: [{ id: 'k1', nome: 'Emergência', telefone: '112' }] }
}

beforeEach(async () => { await db.trips.clear() })

describe('conciergeActions', () => {
  it('converte a checklist (prazo só se for data ISO) e junta documentos a tratar, sem duplicar', () => {
    const itens = checklistNova(base, conciergeRoma)
    expect(itens.map((i) => i.texto)).toEqual(['Passaporte válido', 'Comprar eSIM', 'Seguro de viagem (2 semanas antes)'])
    expect(itens[0].prazo).toBe('2026-04-01')
    expect(itens[1].prazo).toBeUndefined()
    expect(itens[2].categoria).toBe('documentos')
    const depois = { ...base, checklist: itens }
    expect(checklistNova(depois, conciergeRoma)).toHaveLength(0)
  })
  it('reservas sugeridas viram «por reservar»; só aceita links https; sem duplicar', () => {
    const r = reservasNovas(base, conciergeRoma)
    expect(r).toHaveLength(2)
    expect(r.every((x) => x.estado === 'por_reservar')).toBe(true)
    expect(r[0].data).toBe('2026-04-01')
    expect(r[0].link).toBe('https://example.com/coliseu')
    expect(r[1].data).toBe('2026-05-01') // sem data ISO: usa o início da viagem
    expect(r[1].notas).toContain('2 meses antes')
    expect(reservasNovas({ ...base, bookings: r }, conciergeRoma)).toHaveLength(0)
    const mau = reservasNovas(base, { ...conciergeRoma, reservasSugeridas: [{ tipo: 'outro', descricao: 'x', quandoReservar: 'já', link: 'javascript:alert(1)' }] })
    expect(mau[0].link).toBeUndefined()
  })
  it('contactos novos e documentos do Planeador', () => {
    expect(contactosNovos(base, conciergeRoma)).toHaveLength(2)
    expect(contactosNovos({ ...base, contactos: [{ id: 'x', nome: 'emergência' }] }, conciergeRoma)).toHaveLength(1)
    expect(documentosDoPlaneador(mod(base, 'overview', ov)).map((d) => d.texto)).toEqual(['Cartão de cidadão ou passaporte'])
    expect(documentosDoPlaneador(base)).toEqual([])
  })
})

describe('orchestrator (Planear tudo)', () => {
  const mk = (falha: Partial<Record<ModuleKey, string>> = {}) => {
    const ordem: string[] = []
    const runStep = vi.fn(async (key: ModuleKey) => { ordem.push(key); if (falha[key]) throw Object.assign(new Error(falha[key]), { kind: falha[key] === 'auth' ? 'auth' : 'quota' }) })
    return { ordem, runStep, deps: { runStep, reload: async () => base, onProgress: vi.fn(), pause: vi.fn().mockResolvedValue(undefined) } }
  }
  it('corre os 8 passos por ordem, com pausa entre pedidos', async () => {
    const { ordem, deps } = mk()
    const p = await planearTudo(base, deps)
    expect(ordem).toEqual(['overview', 'hotels', 'transport', 'experiences', 'itinerary', 'budget', 'concierge', 'brain'])
    expect(Object.values(p).every((x) => x.estado === 'feito')).toBe(true)
    expect(deps.pause).toHaveBeenCalledTimes(7)
  })
  it('um passo que falha não bloqueia os seguintes e fica marcado para repetir', async () => {
    const { ordem, deps } = mk({ hotels: 'Quota esgotada' })
    const p = await planearTudo(base, deps)
    expect(ordem).toHaveLength(8)
    expect(p.hotels).toEqual({ estado: 'erro', erro: 'Quota esgotada' })
    expect(p.transport.estado).toBe('feito')
    expect(modulosEmFalta(p)).toBe(1)
    // repetir: só o falhado volta a correr
    const r2 = mk()
    const p2 = await planearTudo(base, r2.deps, { anterior: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.estado === 'erro' ? { estado: 'pendente' as const } : v])) as Progresso })
    expect(r2.ordem).toEqual(['hotels'])
    expect(p2.hotels.estado).toBe('feito')
  })
  it('para logo em erros fatais (chave inválida)', async () => {
    const { ordem, deps } = mk({ overview: 'auth' })
    const p = await planearTudo(base, deps)
    expect(ordem).toEqual(['overview'])
    expect(p.overview.estado).toBe('erro')
    expect(p.hotels.estado).toBe('pendente')
  })
  it('salta o que já existe e está atual; «refazer» força tudo', async () => {
    const t = mod(mod(base, 'overview', ov), 'hotels', hotelsRoma)
    expect(progressoInicial(t).overview.estado).toBe('ja_existia')
    expect(progressoInicial({ ...t, perfil: { ...t.perfil, adultos: 3 } }).overview.estado).toBe('pendente') // desatualizado
    const a = mk()
    await planearTudo(t, a.deps)
    expect(a.ordem).toEqual(['transport', 'experiences', 'itinerary', 'budget', 'concierge', 'brain'])
    const b = mk()
    await planearTudo(t, b.deps, { refazer: true, anterior: Object.fromEntries(PASSOS.map((p) => [p.key, { estado: 'pendente' as const }])) })
    expect(b.ordem).toHaveLength(8)
  })
  it('respeita o cancelamento', async () => {
    const ac = new AbortController()
    const { ordem, deps } = mk()
    deps.runStep.mockImplementation(async (k: ModuleKey) => { ordem.push(k); ac.abort() })
    await planearTudo(base, { ...deps, signal: ac.signal })
    expect(ordem).toEqual(['overview'])
  })
})

describe('dashboard (agregados)', () => {
  it('KPIs: gasto previsto vs orçamento, reservas e dias até à partida', () => {
    const k = kpis(cheia(), new Date('2026-04-20T12:00:00'))
    expect(k.gastoPrevisto).toBe(1716)
    expect(k.comparacao.estado).toBe('excedido')
    expect(k.reservasFeitas).toBe(1)
    expect(k.reservasPendentes).toBe(1)
    expect(k.diasAtePartida).toBe(11)
    expect(k.custoDiario).toBe(858) // 1716 / 2 dias
  })
  it('KPIs sem orçamento gerado usam o custo do itinerário × pessoas', () => {
    const t = mod(base, 'itinerary', itineraryRoma)
    expect(kpis(t).gastoPrevisto).toBe(Math.round((75 + 85) * 2))
    expect(kpis(base).gastoPrevisto).toBeUndefined()
  })
  it('gastos por categoria e por dia', () => {
    expect(gastoPorCategoria(cheia()).map((x) => x.nome)).toContain('imprevistos')
    expect(gastoPorCategoria(base)).toEqual([])
    expect(gastoPorDia(cheia())).toHaveLength(2)
    expect(gastoPorDia(cheia())[0]).toMatchObject({ dia: 'Dia 1', custo: 75 })
  })
  it('calendário junta itinerário e reservas, ordenado, ignorando canceladas', () => {
    const t = cheia()
    t.bookings.push({ id: 'b3', tipo: 'outro', descricao: 'Cancelada', data: '2026-05-01', estado: 'cancelado' })
    const g = agruparPorData(eventosCalendario(t))
    expect(Object.keys(g)).toEqual(['2026-05-01', '2026-05-02'])
    expect(g['2026-05-01'].map((e) => e.titulo)).toEqual(['Coliseu', 'Almoço em Monti', 'Fórum Romano', 'Hotel Família', 'Voo TAP'])
    expect(g['2026-05-01'].some((e) => e.titulo === 'Cancelada')).toBe(false)
    expect(eventosCalendario({ ...cheia(), dataInicio: undefined }).every((e) => e.origem === 'reserva')).toBe(true)
  })
  it('marcadores sem repetir nomes e previsão só nos próximos 16 dias', () => {
    const t = cheia()
    const hs = hotelsRoma.hoteis.map((h, i) => (i === 0 ? { ...h, localizacao: { ...h.localizacao, lat: 41.9, lon: 12.5 } } : h))
    const m = marcadores(mod(t, 'hotels', { ...hotelsRoma, hoteis: hs }))
    expect(new Set(m.map((x) => x.label.toLowerCase())).size).toBe(m.length)
    expect(m.some((x) => x.kind === 'hotel')).toBe(true)
    expect(previsaoAplicavel(base, new Date('2026-04-20T12:00:00'))).toBe(true)
    expect(previsaoAplicavel(base, new Date('2026-01-01T12:00:00'))).toBe(false)
    expect(previsaoAplicavel(base, new Date('2026-06-01T12:00:00'))).toBe(false)
  })
  it('documentos urgentes (< 30 dias e por tratar)', () => {
    expect(documentosUrgentes(cheia(), 30, new Date('2026-04-20T12:00:00'))).toHaveLength(1)
    expect(documentosUrgentes(cheia(), 30, new Date('2026-01-01T12:00:00'))).toHaveLength(0)
  })
})

describe('exportações da Fase 6', () => {
  it('Power BI: tabelas com chaves e colunas numéricas', () => {
    const it = { ...itineraryRoma, dias: itineraryRoma.dias.map((d, i) => (i === 0 ? { ...d, blocos: d.blocos.map((b, j) => (j === 0 ? { ...b, local: { ...b.local, lat: 41.89, lon: 12.49 } } : b)) } : d)) }
    const ts = tabelasPowerBi(mod(cheia(), 'itinerary', it))
    expect(ts.map((t) => t.nome)).toEqual(['Viagem', 'Dias', 'Atividades', 'Hoteis', 'Custos', 'Reservas', 'Checklist', 'Documentos', 'Contactos'])
    const at = ts.find((t) => t.nome === 'Atividades')!
    expect(at.linhas).toHaveLength(6)
    const lat = at.colunas.indexOf('Lat')
    expect(typeof at.linhas[0][lat]).toBe('number')
    expect(at.linhas[0][at.colunas.indexOf('IdDia')]).toBe(`${base.id}-d1`)
    expect(ts.find((t) => t.nome === 'Custos')!.linhas).toHaveLength(16) // 8 categorias × 2 cenários
    expect(at.linhas[0][at.colunas.indexOf('Categoria')]).toBe('atracao_ou_outro')
    expect(tabelasPowerBi(base).map((t) => t.nome)).toEqual(['Viagem'])
  })
  it('Power BI Excel: cada folha tem uma Tabela Excel nomeada', async () => {
    const wb = await buildPowerBiWorkbook(cheia())
    expect(wb.worksheets.map((w) => w.name)).toContain('Atividades')
    const ws = wb.getWorksheet('Hoteis')!
    expect(ws.getTable('Hoteis')).toBeTruthy()
    const { default: ExcelJS } = await import('exceljs')
    const lido = new ExcelJS.Workbook()
    await lido.xlsx.load((await wb.xlsx.writeBuffer()) as ArrayBuffer)
    expect(lido.getWorksheet('Reservas')!.getTable('Reservas')).toBeTruthy()
    expect(lido.getWorksheet('Reservas')!.getRow(2).getCell(4).value).toBe('Hotel Família')
  })
  it('CSV por tabela com escape e ZIP com um ficheiro por tabela', async () => {
    expect(tabelaParaCsv({ nome: 'x', colunas: ['a', 'b'], linhas: [['diz "oi", ok', null], [1.5, true]] })).toBe('﻿a,b\r\n"diz ""oi"", ok",\r\n1.5,true\r\n')
    const { default: JSZip } = await import('jszip')
    const zip = await JSZip.loadAsync(await (await buildPowerBiZip(cheia())).arrayBuffer())
    expect(Object.keys(zip.files).sort()).toEqual(['Atividades.csv', 'Checklist.csv', 'Contactos.csv', 'Custos.csv', 'Dias.csv', 'Documentos.csv', 'Hoteis.csv', 'Reservas.csv', 'Viagem.csv'])
  })
  it('.ics inclui reservas (com hora, dia inteiro) e ignora canceladas', () => {
    const t = cheia()
    const ics = buildIcs({ tripId: 't', titulo: 'x', dataInicio: t.dataInicio, itinerario: itineraryRoma, reservas: [...t.bookings, { id: 'b9', tipo: 'outro', descricao: 'x', data: '2026-05-01', estado: 'cancelado' }], agora: new Date('2026-01-01T00:00:00Z') })
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(6 + 2)
    expect(ics).toContain('SUMMARY:[hotel] Hotel Família')
    expect(ics).toContain('DTSTART:20260501T150000')
    expect(ics).toContain('DTSTART;VALUE=DATE:20260501')
    expect(buildIcs({ tripId: 't', titulo: 'x', reservas: t.bookings }).match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })
  it('PDF completo gera um PDF válido', async () => {
    const blob = await buildFullPdf(cheia(), new Date('2026-01-01'))
    expect(blob.size).toBeGreaterThan(5000)
    expect(new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 5))).toBe('%PDF-')
  })
})

describe('patchTrip', () => {
  it('altera campos sem perder os módulos', async () => {
    const t = cheia()
    await saveTrip(t)
    await patchTrip(t.id, (x) => ({ contactos: [...(x.contactos ?? []), { id: 'n', nome: 'Novo' }] }))
    const g = (await db.trips.get(t.id))!
    expect(g.contactos).toHaveLength(2)
    expect(Object.keys(g.modules)).toHaveLength(7)
    await expect(patchTrip('nao-existe', () => ({}))).rejects.toThrow()
  })
})
