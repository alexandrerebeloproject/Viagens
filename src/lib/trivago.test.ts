import { describe, expect, it, vi } from 'vitest'
import resposta from '@/test/fixtures/trivago-artemide.json'
import { createTripObject, defaultProfile } from './db'
import { novaEscolha } from './escolhas'
import { melhorPreco, precosDoHotel, registarOfertas, registarPreco } from './precos'
import { impedimento, lerValor, mesmoHotel, porQuartoNoite, precosTrivago } from './trivago'
import type { Trip } from './types'

const viagem = (extra: Partial<Trip> = {}) => createTripObject({
  origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2099-05-01', dataFim: '2099-05-05', ...extra,
})
const servidor = (corpo: unknown, status = 200) => vi.fn(async () => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status }))
const argumentos = (pedir: ReturnType<typeof servidor>) => JSON.parse((pedir.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).params.arguments

describe('preços da trivago', () => {
  it('pede as datas e hóspedes da viagem e lê as ofertas reais', async () => {
    const pedir = servidor(resposta)
    const r = await precosTrivago(viagem(), 'Hotel Artemide', 'EUR', pedir)
    expect(argumentos(pedir)).toMatchObject({ query: 'Hotel Artemide, Roma', arrival: '2099-05-01', departure: '2099-05-05', adults: 2, rooms: 1, currency: 'EUR', language: 'PT_PT' })
    expect(r.hotel).toBe('Hotel Artemide')
    expect(r.ofertas.map((o) => [o.site, o.total])).toEqual([['booking', 1632], ['Prestigia', 1961], ['sembo', 1885]])
    expect(r.ofertas[0].condicoes).toBe('Sem pequeno-almoço · Não reembolsável')
  })

  it('também lê a resposta em eventos e ignora outras moedas e ligações inseguras', async () => {
    const h = resposta.result.structuredContent.accommodations[0]
    const deals = [{ ...h.deals[0], currency: 'USD' }, { ...h.deals[1], deal_url: 'javascript:alert(1)' }, h.deals[2]]
    const corpo = `event: message\ndata: ${JSON.stringify({ result: { structuredContent: { accommodations: [{ ...h, deals }] } } })}\n\n`
    expect((await precosTrivago(viagem(), 'Hotel Artemide', 'EUR', servidor(corpo))).ofertas.map((o) => o.site)).toEqual(['sembo'])
  })

  it('explica o que correu mal', async () => {
    const pedir = (s: ReturnType<typeof servidor>) => precosTrivago(viagem(), 'X', 'EUR', s)
    await expect(pedir(servidor('', 500))).rejects.toThrow(/Não foi possível contactar/)
    await expect(pedir(servidor({ result: { structuredContent: { error: 'nada' } } }))).rejects.toThrow(/não encontrou/)
    await expect(pedir(servidor({ result: { structuredContent: { accommodations: [{ accommodation_name: 'X', deals: [] }] } } }))).rejects.toThrow(/Sem ofertas/)
  })

  it('não pesquisa sem datas futuras nem sem as idades das crianças', () => {
    const agora = new Date(2027, 0, 10)
    expect(impedimento(viagem({ dataInicio: undefined }), agora)).toMatch(/datas/)
    expect(impedimento(viagem({ dataInicio: '2027-01-01' }), agora)).toMatch(/já passaram/)
    const comCriancas = viagem({ perfil: { ...defaultProfile, adultos: 2, criancas: 2 } })
    expect(impedimento(comCriancas, agora)).toMatch(/idade/)
    expect(impedimento({ ...comCriancas, idadesCriancas: [5, 9] }, agora)).toBeUndefined()
  })

  it('lê os valores com vírgula ou ponto nos milhares', () => {
    expect(['408€', '1,632€', '1.632 €', '1 632 €', 'US$1,234.50', '89,5 €'].map(lerValor)).toEqual([408, 1632, 1632, 1632, 1234.5, 89.5])
    expect(lerValor('—')).toBeUndefined()
  })

  it('só aceita sozinho quando é claramente o mesmo hotel', () => {
    expect(mesmoHotel('Hotel Lisboa Plaza', 'Hotel Lisboa Plaza, A Lisbon Heritage Collection', 'Lisboa')).toBe(true)
    expect(mesmoHotel('Hotel Artemide Roma', 'Hotel Artemide', 'Roma')).toBe(true)
    expect(mesmoHotel('Hotel Roma', 'Hotel Quirinale', 'Roma')).toBe(false)
    expect(mesmoHotel('Hotel Barato', 'Hotel Artemide', 'Roma')).toBe(false)
  })

  it('guarda o preço por quarto e noite, sem apagar o que foi escrito à mão', async () => {
    let t = viagem({ perfil: { ...defaultProfile, adultos: 4, criancas: 0 } })
    t = { ...t, escolhas: [novaEscolha(t, { categoria: 'hotel', nome: 'Hotel Artemide', money: { min: 300, max: 400, moeda: 'EUR' }, unidade: 'noite' })] }
    t = { ...t, ...registarPreco(t, 'Hotel Artemide', 'outro', 250) }
    const ofertas = (total: number, site = 'booking') => [{ site, total, url: 'https://www.trivago.pt/x' }].map(({ total: v, ...o }) => ({ ...o, valor: porQuartoNoite(v, t) }))
    t = { ...t, ...registarOfertas(t, 'Hotel Artemide', ofertas(3610)) }
    expect(melhorPreco(precosDoHotel(t, 'Hotel Artemide'))).toMatchObject({ site: 'outro', valor: 250 })
    expect(precosDoHotel(t, 'Hotel Artemide').find((p) => p.site === 'booking')).toMatchObject({ valor: 451.25, auto: true })
    t = { ...t, ...registarOfertas(t, 'Hotel Artemide', ofertas(1600, 'sembo')) }
    expect(precosDoHotel(t, 'Hotel Artemide').map((p) => p.site)).toEqual(['outro', 'sembo'])
    expect(t.escolhas![0].preco).toBe(200)
  })
})
