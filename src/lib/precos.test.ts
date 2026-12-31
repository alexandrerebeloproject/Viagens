import { describe, expect, it } from 'vitest'
import { kpis, legendaGasto } from './dashboard'
import { createTripObject, defaultProfile } from './db'
import { bookingUrl, tripLinkParams } from './deeplinks'
import { ajustarPreco, novaEscolha } from './escolhas'
import { lerPreco, melhorPreco, precoVisto, precosDoHotel, registarPreco, urlsDoHotel } from './precos'
import type { Trip } from './types'

const viagem = (extra: Partial<Trip> = {}) => createTripObject({
  origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2 }, dataInicio: '2027-05-01', dataFim: '2027-05-05', ...extra,
})
const registar = (t: Trip, site: Parameters<typeof registarPreco>[2], valor?: number) => ({ ...t, ...registarPreco(t, 'Hotel Artemide', site, valor) })

describe('comparação de preços entre sites', () => {
  it('guarda o preço de cada site e escolhe o mais barato', () => {
    const t = registar(registar(viagem(), 'booking', 160), 'trivago', 142)
    expect(precosDoHotel(t, 'hotel artemide').map((p) => [p.site, p.valor])).toEqual([['booking', 160], ['trivago', 142]])
    expect(melhorPreco(precosDoHotel(t, 'Hotel Artemide'))?.site).toBe('trivago')
    expect(precoVisto(t, 'Hotel Artemide')).toBe(142)
    expect(precoVisto(registar(t, 'trivago'), 'Hotel Artemide')).toBe(160)
    expect(registar(registar(t, 'trivago'), 'booking').precosVistos).toEqual({})
  })

  it('não mistura hotéis com nomes parecidos quando há o nome exato', () => {
    let t = viagem()
    t = { ...t, ...registarPreco(t, 'Hotel Roma Palace', 'booking', 300) }
    t = { ...t, precosVistos: { ...t.precosVistos, 'Hotel Roma': { valor: 90, em: '2027-01-01' } } }
    expect(precoVisto(t, 'Hotel Roma')).toBe(90)
  })

  it('um preço visto para outras datas deixa de contar', () => {
    const t = registar(viagem(), 'booking', 160)
    const outras = { ...t, dataInicio: '2027-06-01', dataFim: '2027-06-05' }
    expect(precosDoHotel(outras, 'Hotel Artemide')[0].atual).toBe(false)
    expect(precoVisto(outras, 'Hotel Artemide')).toBeUndefined()
  })

  it('mantém o preço que já estava registado nas viagens antigas', () => {
    const t = viagem({ precosVistos: { 'Hotel Artemide': { valor: 150, em: '2026-12-01' } } })
    expect(precoVisto(t, 'Hotel Artemide')).toBe(150)
    const depois = registar(t, 'booking', 170)
    expect(precosDoHotel(depois, 'Hotel Artemide').map((p) => p.site)).toEqual(['booking', 'outro'])
    expect(precoVisto(depois, 'Hotel Artemide')).toBe(150)
  })

  it('a escolha do hotel acompanha o mais barato, sem tocar em preços escritos à mão nem em reservas', () => {
    let t = viagem()
    const e = novaEscolha(t, { categoria: 'hotel', nome: 'Hotel Artemide', money: { min: 150, max: 190, moeda: 'EUR' }, unidade: 'noite' })
    t = { ...t, escolhas: [e] }
    t = registar(t, 'booking', 160)
    expect(t.escolhas![0]).toMatchObject({ preco: 160, precoDoSite: true })
    t = registar(t, 'trivago', 142)
    expect(t.escolhas![0].preco).toBe(142)
    const semPrecos = registar(registar(t, 'trivago'), 'booking')
    expect(semPrecos.escolhas![0]).toMatchObject({ preco: 170, precoAjustado: false })
    const aMao = { ...t, escolhas: ajustarPreco(t.escolhas!, e.id, 99) }
    expect(registar(aMao, 'expedia', 100).escolhas![0].preco).toBe(99)
    const reservada = { ...t, escolhas: [{ ...t.escolhas![0], reservado: true }] }
    expect(registar(reservada, 'expedia', 100).escolhas![0].preco).toBe(142)
  })

  it('lê os preços como os sites os mostram', () => {
    expect(['142', '142,50', '1.234', '1 234,50 €', '1,234.50', '89.9'].map(lerPreco)).toEqual([142, 142.5, 1234, 1234.5, 1234.5, 89.9])
    expect(lerPreco('  ')).toBeNull()
    expect(lerPreco('abc')).toBeUndefined()
    expect(lerPreco('0')).toBeUndefined()
  })

  it('os links pedem os quartos usados no total', () => {
    const t = viagem({ perfil: { ...defaultProfile, adultos: 4 } })
    expect(bookingUrl(tripLinkParams(t))).toContain('no_rooms=2')
    expect(urlsDoHotel(t, 'Hotel Artemide').expedia).toContain('rooms=2')
  })
})

describe('legenda do gasto previsto', () => {
  it('não manda gerar o Orçamento quando só falta definir um valor', () => {
    const base = kpis(viagem())
    expect(legendaGasto(base)).toBe('Gera o Orçamento')
    expect(legendaGasto({ ...base, gastoPrevisto: 1672 })).toBe('Sem orçamento definido')
  })
})
