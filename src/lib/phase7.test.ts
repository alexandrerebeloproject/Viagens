import { describe, expect, it } from 'vitest'
import { AcaoSchema, ACOES_RAPIDAS, chatSystemPrompt, descreverAcao, extrairAcoes, prepararAcao } from './chat'
import { createTripObject, defaultProfile } from './db'
import { detetarInsights, insightsDoLlm, mesmaCoisa, todosInsights } from './insights'
import { encontrarConflitos } from './itineraryView'
import { hashInputs } from './llm/hash'
import type { ModuleKey, Trip } from './types'
import { budgetRoma, brainRoma, hotelsRoma, itineraryRoma, overviewRoma } from '@/test/fixtures/roma'

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-02', orcamentoTotal: 1500 })
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({ ...t, modules: { ...t.modules, [key]: { data, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } } })
const cheia = () => [['overview', overviewRoma], ['hotels', hotelsRoma], ['itinerary', itineraryRoma], ['budget', budgetRoma], ['brain', brainRoma]].reduce((t, [k, d]) => mod(t, k as ModuleKey, d), base)

describe('insights por regras', () => {
  it('deteta conflitos de horário e orçamento excedido', () => {
    const ins = detetarInsights(cheia(), new Date('2026-01-01T12:00:00'))
    const conflito = ins.find((i) => i.id.startsWith('regra:conflito:2'))
    expect(conflito).toMatchObject({ tipo: 'conflito', severidade: 'alta', pagina: 'itinerario' })
    const orc = ins.find((i) => i.id === 'regra:orcamento')!
    expect(orc.severidade).toBe('media') // económico (825) cabe; intermédio (1716) não
    expect(orc.texto).toContain('1716')
    expect(orc.acaoSugerida).toContain('Hotéis')
  })
  it('orçamento: «alta» quando nem o económico cabe; nada quando cabe ou não há orçamento', () => {
    expect(detetarInsights({ ...cheia(), orcamentoTotal: 500 }).find((i) => i.id === 'regra:orcamento')?.severidade).toBe('alta')
    expect(detetarInsights({ ...cheia(), orcamentoTotal: 5000 }).find((i) => i.id === 'regra:orcamento')).toBeUndefined()
    expect(detetarInsights({ ...cheia(), orcamentoTotal: undefined }).find((i) => i.id === 'regra:orcamento')).toBeUndefined()
  })
  it('reserva antecipada sem booking → decisão; com booking correspondente desaparece (sem acentos/maiúsculas)', () => {
    const sem = detetarInsights(cheia()).filter((i) => i.id.startsWith('regra:reservar:')).map((i) => i.titulo)
    expect(sem).toContain('Reservar: Coliseu')
    expect(sem).toContain('Reservar: Museus do Vaticano')
    const t = { ...cheia(), bookings: [{ id: 'b', tipo: 'atividade' as const, descricao: 'COLISEU — bilhete 9h', data: '2026-05-01', estado: 'reservado' as const }] }
    const depois = detetarInsights(t).filter((i) => i.id.startsWith('regra:reservar:')).map((i) => i.titulo)
    expect(depois).not.toContain('Reservar: Coliseu')
    const cancelada = { ...t, bookings: [{ ...t.bookings[0], estado: 'cancelado' as const }] }
    expect(detetarInsights(cancelada).map((i) => i.titulo)).toContain('Reservar: Coliseu')
  })
  it('reservas pendentes a < 14 dias e documentos urgentes', () => {
    const t = { ...cheia(), bookings: [{ id: 'b', tipo: 'voo' as const, descricao: 'Voo TAP', data: '2026-05-01', estado: 'por_reservar' as const }], checklist: [{ id: 'c', categoria: 'documentos' as const, texto: 'Passaporte', feito: false, prazo: '2026-04-20' }] }
    const ins = detetarInsights(t, new Date('2026-04-25T12:00:00'))
    expect(ins.find((i) => i.id === 'regra:reservas_pendentes')?.titulo).toContain('1 reserva(s)')
    expect(ins.find((i) => i.id === 'regra:documento:c')?.severidade).toBe('alta')
    expect(detetarInsights(t, new Date('2026-01-01T12:00:00')).some((i) => i.id === 'regra:reservas_pendentes')).toBe(false)
  })
  it('sem módulos não há insights', () => expect(detetarInsights(base)).toEqual([]))
})

describe('menos ruído nos insights', () => {
  it('atrasos de poucos minutos não são conflito; atrasos médios são «media» e grandes «alta»', () => {
    const bloco = (hora: string, dur: number, desl: number) => ({ ...itineraryRoma.dias[0].blocos[0], hora, duracaoMin: dur, deslocacaoAnterior: { modo: 'a pé', minutos: desl } })
    const dia = (b2: ReturnType<typeof bloco>) => ({ ...itineraryRoma.dias[0], blocos: [bloco('10:00', 150, 0), b2] })
    expect(encontrarConflitos(dia(bloco('12:30', 60, 3)))).toEqual([]) // chega 12:33: 3 min de atraso
    expect(encontrarConflitos(dia(bloco('12:30', 60, 5)))).toEqual([]) // 5 min (limite)
    const c = encontrarConflitos(dia(bloco('12:30', 60, 10)))
    expect(c).toHaveLength(1)
    expect(c[0].atrasoMin).toBe(10)
    expect(c[0].mensagem).toContain('10 min depois')
    const sev = (desl: number) => detetarInsights(mod(base, 'itinerary', { ...itineraryRoma, dias: [dia(bloco('12:30', 60, desl))] })).find((i) => i.id.startsWith('regra:conflito'))?.severidade
    expect(sev(10)).toBe('media')
    expect(sev(40)).toBe('alta')
  })
  it('mesma atração com nomes diferentes conta uma vez e uma reserva cobre as variantes', () => {
    expect(mesmaCoisa('A Última Ceia (Santa Maria delle Grazie)', 'A Última Ceia (Leonardo da Vinci / Santa Maria delle Grazie)')).toBe(true)
    expect(mesmaCoisa('Coliseu — bilhete com hora', 'Coliseu')).toBe(true)
    expect(mesmaCoisa('Museus do Vaticano', 'Basílica de São Pedro')).toBe(false)
    expect(mesmaCoisa('Hotel Roma', 'Hotel Milão')).toBe(false)
    expect(mesmaCoisa('', 'x')).toBe(false)
    const ov2 = { ...overviewRoma, atracoesImperdiveis: [
      { nome: 'A Última Ceia (Santa Maria delle Grazie)', tempoVisita: '45 min', reservarAntecipado: true },
      { nome: 'A Última Ceia (Leonardo da Vinci / Santa Maria delle Grazie)', tempoVisita: '45 min', reservarAntecipado: true },
    ] }
    const t = mod(base, 'overview', ov2)
    expect(detetarInsights(t).filter((i) => i.id.startsWith('regra:reservar:'))).toHaveLength(1)
    const comReserva = { ...t, bookings: [{ id: 'b', tipo: 'atividade' as const, descricao: 'Última Ceia 10h', data: '2026-05-01', estado: 'reservado' as const }] }
    expect(detetarInsights(comReserva).filter((i) => i.id.startsWith('regra:reservar:'))).toHaveLength(0)
  })
})

describe('insights: junção, filtro por página e ignorados', () => {
  it('junta regras e LLM, ordena por gravidade e filtra por página', () => {
    const t = cheia()
    const todos = todosInsights(t, { agora: new Date('2026-01-01T12:00:00') })
    expect(todos.length).toBeGreaterThan(insightsDoLlm(t).length)
    expect(todos[0].severidade).toBe('alta')
    expect(todosInsights(t, { pagina: 'hoteis' }).map((i) => i.titulo)).toEqual(['Fica em Termini'])
    expect(insightsDoLlm(t).map((i) => i.origem)).toEqual(['llm', 'llm', 'llm'])
    expect(insightsDoLlm(base)).toEqual([])
  })
  it('ignora os dispensados (a menos que se peça)', () => {
    const t = { ...cheia(), insightsDispensados: ['llm:alternativa:Fica em Termini'] }
    expect(todosInsights(t, { pagina: 'hoteis' })).toEqual([])
    expect(todosInsights(t, { pagina: 'hoteis', incluirDispensados: true })).toHaveLength(1)
  })
})

describe('chat: contexto e ações', () => {
  it('o prompt de sistema inclui perfil, módulos gerados, reservas e instruções de sugestão/ação', () => {
    const p = chatSystemPrompt({ ...cheia(), bookings: [{ id: 'b', tipo: 'hotel', descricao: 'Hotel Família', data: '', estado: 'pago' }] })
    expect(p).toContain('Destino: Roma')
    expect(p).toContain('### hotels')
    expect(p).toContain('Hotel Família')
    expect(p).toContain('Hotel Família (pago)')
    expect(p).toContain('sugere 1 a 3 decisões ou alternativas')
    expect(p).toContain('```acao')
    expect(p).not.toContain('"extras"')
    expect(chatSystemPrompt(base)).toContain('Planear tudo')
  })
  it('botões rápidos pedidos pelo plano', () => expect(ACOES_RAPIDAS.map((a) => a.rotulo)).toEqual(['Mais barato?', 'Plano para chuva', 'Bairro alternativo', 'O que estou a esquecer?']))
  it('extrai ações válidas, remove os blocos e ignora inválidos', () => {
    const t = 'Sugiro trocar.\n```acao\n{"tipo":"trocar_hotel_base","nome":"Hotel Família","motivo":"mais perto"}\n```\nOutra:\n```acao\n{"tipo":"inventado"}\n```\n```acao\nnão é json\n```\nFim.'
    const r = extrairAcoes(t)
    expect(r.acoes).toEqual([{ tipo: 'trocar_hotel_base', nome: 'Hotel Família', motivo: 'mais perto' }])
    expect(r.texto).not.toContain('```')
    expect(r.texto).toContain('Sugiro trocar.')
    expect(r.texto).toContain('Fim.')
  })
  it('durante o streaming esconde um bloco ainda incompleto', () => {
    expect(extrairAcoes('Olá\n```acao\n{"tipo":"adic').texto).toBe('Olá')
    expect(extrairAcoes('sem ações').acoes).toEqual([])
  })
  it('valida e descreve as ações', () => {
    expect(AcaoSchema.safeParse({ tipo: 'adicionar_checklist', texto: 'x' }).data).toMatchObject({ categoria: 'outro' })
    expect(AcaoSchema.safeParse({ tipo: 'adicionar_reserva', descricao: 'x', data: '01/05' }).success).toBe(false)
    expect(descreverAcao({ tipo: 'trocar_hotel_base', nome: 'H', motivo: '' })).toContain('«H»')
    expect(descreverAcao({ tipo: 'adicionar_reserva', descricao: 'Jantar', reservaTipo: 'restaurante', data: '2026-05-01' })).toContain('(2026-05-01)')
    expect(descreverAcao({ tipo: 'adicionar_checklist', texto: 'eSIM', categoria: 'tecnologia' })).toContain('eSIM')
  })
})

describe('chat: aplicar ações (só depois de confirmar)', () => {
  it('trocar hotel base: atualiza o itinerário, resolvendo o nome na lista de hotéis', () => {
    const t = cheia()
    const nome = hotelsRoma.hoteis[0].nome
    const r = prepararAcao(t, { tipo: 'trocar_hotel_base', nome: nome.toUpperCase(), motivo: 'perto' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(t.modules.itinerary!.data).toBe(itineraryRoma) // nada foi alterado ainda
    const patch = r.patch(t)
    expect((patch.modules!.itinerary!.data as { hotelBase: { nome: string; motivo: string } }).hotelBase).toEqual({ nome, motivo: 'perto' })
    expect(patch.modules!.hotels).toBe(t.modules.hotels)
  })
  it('recusa hotel fora da lista e itinerário em falta', () => {
    expect(prepararAcao(cheia(), { tipo: 'trocar_hotel_base', nome: 'Hotel Inventado XYZ', motivo: '' })).toEqual({ ok: false, erro: '«Hotel Inventado XYZ» não está na lista de hotéis da viagem.' })
    expect(prepararAcao(base, { tipo: 'trocar_hotel_base', nome: 'x', motivo: '' }).ok).toBe(false)
  })
  it('checklist e reservas: acrescenta sem duplicar', () => {
    const r = prepararAcao(base, { tipo: 'adicionar_checklist', texto: 'Comprar eSIM', categoria: 'tecnologia' })
    expect(r.ok && r.patch(base).checklist).toMatchObject([{ texto: 'Comprar eSIM', categoria: 'tecnologia', feito: false }])
    const dup = { ...base, checklist: [{ id: '1', categoria: 'outro' as const, texto: 'comprar esim', feito: false }] }
    expect(prepararAcao(dup, { tipo: 'adicionar_checklist', texto: 'Comprar eSIM', categoria: 'outro' }).ok).toBe(false)
    const b = prepararAcao(base, { tipo: 'adicionar_reserva', descricao: 'Jantar na Trattoria', reservaTipo: 'restaurante' })
    expect(b.ok && b.patch(base).bookings).toMatchObject([{ descricao: 'Jantar na Trattoria', estado: 'por_reservar', data: '2026-05-01', tipo: 'restaurante' }])
    expect(prepararAcao({ ...base, bookings: [{ id: 'x', tipo: 'outro', descricao: 'JANTAR NA TRATTORIA', data: '', estado: 'reservado' }] }, { tipo: 'adicionar_reserva', descricao: 'Jantar na Trattoria', reservaTipo: 'outro' }).ok).toBe(false)
  })
})
