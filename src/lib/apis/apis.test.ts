import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db'
import { estimateWalkMinutes, haversineKm } from '../geo'
import { TTL, cached, purgeExpiredCache } from './cache'
import { convertWithRates, getRates } from './frankfurter'
import { geocode, throttled } from './nominatim'
import { aggregateMonthly } from './openMeteo'
import { estimateRoute, route } from './osrm'
import { parseCountry } from './restCountries'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
beforeEach(async () => { await db.cache.clear() })
afterEach(() => vi.unstubAllGlobals())

describe('geo', () => {
  it('haversine Lisboa–Porto ≈ 274 km', () => {
    const d = haversineKm({ lat: 38.7223, lon: -9.1393 }, { lat: 41.1579, lon: -8.6291 })
    expect(d).toBeGreaterThan(268); expect(d).toBeLessThan(280)
  })
  it('caminhada estimada', () => expect(estimateWalkMinutes(1)).toBe(15))
})

describe('cache', () => {
  it('reutiliza o valor até expirar', async () => {
    const fn = vi.fn().mockResolvedValue(1)
    await cached('k', 1000, fn, 0)
    await cached('k', 1000, fn, 500)
    expect(fn).toHaveBeenCalledTimes(1)
    await cached('k', 1000, fn, 1500)
    expect(fn).toHaveBeenCalledTimes(2)
  })
  it('limpa entradas expiradas', async () => {
    await cached('a', 10, async () => 1, 0)
    await purgeExpiredCache(100)
    expect(await db.cache.count()).toBe(0)
  })
})

describe('câmbio', () => {
  const rates = { EUR: 1, USD: 1.1, GBP: 0.85 }
  it('converte via taxas', () => {
    expect(convertWithRates(100, 'EUR', 'USD', rates, 'EUR')).toBeCloseTo(110)
    expect(convertWithRates(110, 'USD', 'EUR', rates, 'EUR')).toBeCloseTo(100)
    expect(convertWithRates(50, 'GBP', 'GBP', rates, 'EUR')).toBe(50)
  })
  it('moeda desconhecida lança erro', () => expect(() => convertWithRates(1, 'EUR', 'XXX', rates, 'EUR')).toThrow(/XXX/))
  it('getRates usa o domínio alternativo se o primeiro falhar, e a cache depois', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 500 }))
      .mockResolvedValueOnce(json({ rates: { USD: 1.2 } }))
    vi.stubGlobal('fetch', f)
    expect(await getRates('EUR')).toEqual({ USD: 1.2, EUR: 1 })
    await getRates('EUR')
    expect(f).toHaveBeenCalledTimes(2)
    expect(f.mock.calls[1][0]).toContain('api.frankfurter.app')
  })
})

describe('clima', () => {
  it('agrega por mês', () => {
    const r = aggregateMonthly({
      time: ['2025-01-01', '2025-01-02', '2025-02-01'],
      temperature_2m_max: [10, 12, 20], temperature_2m_min: [2, 4, 8], precipitation_sum: [0, 4, 2],
    })
    expect(r).toEqual([
      { mes: 1, tMax: 11, tMin: 3, chuvaMm: 4, diasChuva: 1 },
      { mes: 2, tMax: 20, tMin: 8, chuvaMm: 2, diasChuva: 1 },
    ])
  })
})

describe('países', () => {
  it('interpreta resposta', () => {
    const c = parseCountry({ name: { common: 'Itália' }, cca2: 'IT', capital: ['Roma'], currencies: { EUR: { name: 'Euro', symbol: '€' } }, languages: { ita: 'Italian' }, idd: { root: '+3', suffixes: ['9'] }, timezones: ['UTC+01:00'] })
    expect(c).toMatchObject({ nome: 'Itália', codigo: 'IT', capital: 'Roma', indicativo: '+39' })
    expect(c.moedas[0].codigo).toBe('EUR')
  })
})

describe('Nominatim', () => {
  it('serializa pedidos respeitando o intervalo', async () => {
    const times: number[] = []
    await Promise.all([1, 2, 3].map(() => throttled(async () => { times.push(Date.now()) }, 50)))
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(45)
    expect(times[2] - times[1]).toBeGreaterThanOrEqual(45)
  })
  it('geocodifica e guarda em cache', async () => {
    const f = vi.fn().mockResolvedValue(json([{ lat: '41.9', lon: '12.5', display_name: 'Roma, Itália' }]))
    vi.stubGlobal('fetch', f)
    const r = await geocode('Roma')
    expect(r).toEqual({ lat: 41.9, lon: 12.5, nome: 'Roma, Itália' })
    await geocode('roma')
    expect(f).toHaveBeenCalledTimes(1)
  }, 10000)
  it('sem resultados devolve undefined', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([])))
    expect(await geocode('zzzzqqq')).toBeUndefined()
  }, 10000)
})

describe('OSRM', () => {
  const a = { lat: 41.9, lon: 12.49 }, b = { lat: 41.89, lon: 12.48 }
  it('usa o serviço de rotas', async () => {
    const f = vi.fn().mockResolvedValue(json({ code: 'Ok', routes: [{ duration: 600, distance: 800 }] }))
    vi.stubGlobal('fetch', f)
    expect(await route(a, b, 'foot')).toEqual({ minutos: 10, km: 0.8, estimado: false })
    expect(f.mock.calls[0][0]).toContain('routed-foot')
  })
  it('cai para estimativa se falhar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('x')))
    const r = await route({ lat: 1, lon: 1 }, { lat: 1.01, lon: 1 }, 'foot')
    expect(r.estimado).toBe(true)
    expect(r.minutos).toBeGreaterThan(0)
    expect(estimateRoute(a, b, 'car').estimado).toBe(true)
  })
})

describe('TTL', () => { it('câmbio 12 h', () => expect(TTL.cambio).toBe(43200000)) })
