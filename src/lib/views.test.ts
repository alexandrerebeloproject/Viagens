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
