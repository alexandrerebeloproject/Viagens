import { describe, expect, it } from 'vitest'
import { filterByMaxPrice, findHotel, sortHotels } from './hotelsView'
import { MODO_LABEL, filterOpcoes, scoreGlobal } from './transportView'
import { HotelsSchema } from './schemas/hotels'
import { OverviewSchema } from './schemas/overview'
import { TransportSchema } from './schemas/transport'
import { hotelsRoma, overviewRoma, transportRoma } from '@/test/fixtures/roma'

describe('fixtures validam os esquemas', () => {
  it('overview, hotéis e transportes', () => {
    expect(OverviewSchema.safeParse(overviewRoma).success).toBe(true)
    expect(HotelsSchema.safeParse(hotelsRoma).success).toBe(true)
    expect(TransportSchema.safeParse(transportRoma).success).toBe(true)
  })
  it('listas em falta ficam vazias (tolerância a respostas incompletas)', () => {
    const r = OverviewSchema.parse({ ...overviewRoma, restaurantes: undefined, dicasSeguranca: undefined })
    expect(r.restaurantes).toEqual([])
    expect(r.dicasSeguranca).toEqual([])
  })
  it('rejeita classificações fora de 1-5 e modos desconhecidos', () => {
    expect(TransportSchema.safeParse({ ...transportRoma, opcoes: [{ ...transportRoma.opcoes[0], conforto: 9 }] }).success).toBe(false)
    expect(TransportSchema.safeParse({ ...transportRoma, opcoes: [{ ...transportRoma.opcoes[0], modo: 'teletransporte' }] }).success).toBe(false)
  })
})

describe('hotelsView', () => {
  const h = hotelsRoma.hoteis
  it('ordena por preço, avaliação, qualidade/preço e categoria', () => {
    expect(sortHotels(h, 'preco').map((x) => x.nome)).toEqual(['Hotel Barato', 'Hotel Família', 'Hotel Luxo'])
    expect(sortHotels(h, 'avaliacao')[0].nome).toBe('Hotel Luxo')
    expect(sortHotels(h, 'avaliacao').at(-1)?.nome).toBe('Hotel Família') // sem avaliação fica no fim
    expect(sortHotels(h, 'qualidadePreco')[0].nome).toBe('Hotel Família')
    expect(sortHotels(h, 'categoria')[0].categoria).toBe(5)
  })
  it('não altera a lista original', () => {
    const antes = h.map((x) => x.nome)
    sortHotels(h, 'preco')
    expect(h.map((x) => x.nome)).toEqual(antes)
  })
  it('filtra por preço máximo (ponto médio)', () => {
    expect(filterByMaxPrice(h, 200).map((x) => x.nome)).toEqual(['Hotel Barato', 'Hotel Família'])
    expect(filterByMaxPrice(h, undefined)).toHaveLength(3)
    expect(filterByMaxPrice(h, 10)).toHaveLength(0)
  })
  it('encontra hotel por nome aproximado', () => {
    expect(findHotel(h, ' hotel luxo ')?.nome).toBe('Hotel Luxo')
    expect(findHotel(h, 'Hotel Luxo & Spa')?.nome).toBe('Hotel Luxo')
    expect(findHotel(h, 'Inexistente')).toBeUndefined()
  })
})

describe('transportView', () => {
  it('filtra por âmbito e disponibilidade', () => {
    expect(filterOpcoes(transportRoma.opcoes, 'chegada').map((o) => o.modo)).toEqual(['aviao'])
    expect(filterOpcoes(transportRoma.opcoes, 'chegada', false)).toHaveLength(2)
    expect(filterOpcoes(transportRoma.opcoes, 'local').map((o) => MODO_LABEL[o.modo])).toEqual(['Metro'])
  })
  it('pontuação global é a média arredondada', () => {
    expect(scoreGlobal({ conforto: 4, seguranca: 5, sustentabilidade: 2 })).toBe(3.7)
  })
})

describe('hotéis: filtros, totais e histórico', async () => {
  const { filtrarHoteis, rotuloNota, totalEstadia, juntarHistorico, tendencia, alternarGuardado, estaGuardado } = await import('./hotelsView')
  const mk = (nome: string, min: number, max: number, extra: Record<string, unknown> = {}) => ({
    nome, localizacao: { nome, bairro: 'Centro' }, categoria: 3, precoMedioNoite: { min, max, moeda: 'EUR' }, vantagens: [], desvantagens: [],
    distanciaAtracoes: [], acessoTransportes: '', perfilIdeal: [], relacaoQualidadePreco: 7, ...extra,
  })
  const hs = [mk('A', 50, 70, { pequenoAlmoco: true, avaliacao: { nota: 9.1, escala: 10, fonte: 'x' } }), mk('B', 150, 200, { categoria: 5, cancelamentoGratis: true })] as never[]
  it('filtra por preço, estrelas, nota e comodidades', () => {
    expect(filtrarHoteis(hs, { min: 100 }).map((h: { nome: string }) => h.nome)).toEqual(['B'])
    expect(filtrarHoteis(hs, { estrelas: 4 })).toHaveLength(1)
    expect(filtrarHoteis(hs, { notaMin: 9 })).toHaveLength(1)
    expect(filtrarHoteis(hs, { pequenoAlmoco: true, cancelamentoGratis: true })).toHaveLength(0)
  })
  it('calcula o total da estadia e o rótulo da nota', () => {
    expect(totalEstadia(60, 4, 1)).toBe(240)
    expect(rotuloNota(9.1)).toBe('Excelente')
    expect(rotuloNota(7.5)).toBe('Bom')
  })
  it('guarda o histórico e a tendência por geração', () => {
    const h1 = juntarHistorico(undefined, hs, '2026-01-01')
    const h2 = juntarHistorico(h1, [mk('A', 70, 90)] as never[], '2026-02-01')
    expect(tendencia(h2, 'A')).toBe(20)
    expect(tendencia(h2, 'B')).toBeUndefined()
    expect(juntarHistorico(h2, hs, '2026-02-01').A).toHaveLength(2)
  })
  it('alterna os guardados', () => {
    const t = { guardados: alternarGuardado({ guardados: [] } as never, 'Hotel X') } as never
    expect(estaGuardado(t, 'hotel x')).toBe(true)
  })
})

describe('hotéis: filtro de localização', async () => {
  const { cumprePerto, filtrarHoteis } = await import('./hotelsView')
  const h = (extra: Record<string, unknown>) => ({ nome: 'X', localizacao: { nome: 'X' }, categoria: 3, precoMedioNoite: { min: 50, max: 70, moeda: 'EUR' }, vantagens: [], desvantagens: [], distanciaAtracoes: [], acessoTransportes: '', perfilIdeal: [], relacaoQualidadePreco: 7, ...extra }) as never
  it('reconhece estação, aeroporto, metro e centro', () => {
    expect(cumprePerto(h({ acessoTransportes: 'A 3 min da estação de São Bento' }), 'Perto da estação de comboio')).toBe(true)
    expect(cumprePerto(h({ acessoTransportes: 'Shuttle para o aeroporto' }), 'Perto do aeroporto')).toBe(true)
    expect(cumprePerto(h({ acessoTransportes: 'A 500 metros da praça' }), 'Perto do metro')).toBe(false)
    expect(cumprePerto(h({ distanciaAtracoes: [{ atracao: 'Sé', km: 0.5, minutosAPe: 6 }] }), 'Perto do centro histórico')).toBe(true)
    expect(cumprePerto(h({ desvantagens: ['longe do centro'] }), 'Perto do centro histórico')).toBe(false)
  })
  it('filtra exigindo todas as localizações escolhidas', () => {
    const hs = [h({ nome: 'A', acessoTransportes: 'metro e estação de comboio' }), h({ nome: 'B', acessoTransportes: 'metro' })]
    expect(filtrarHoteis(hs, { perto: ['Perto do metro', 'Perto da estação de comboio'] }).map((x: { nome: string }) => x.nome)).toEqual(['A'])
  })
})
