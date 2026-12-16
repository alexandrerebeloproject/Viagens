import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTripObject, defaultProfile } from '../db'
import type { OverviewData } from '../schemas/overview'
import type { Trip } from '../types'
import { hotelsRoma, overviewRoma } from '@/test/fixtures/roma'

vi.mock('../apis/nominatim', () => ({ geocode: vi.fn() }))
vi.mock('../apis/openMeteo', () => ({ getMonthlyClimate: vi.fn() }))
vi.mock('../apis/restCountries', () => ({ getCountry: vi.fn() }))
vi.mock('../apis/frankfurter', () => ({ getRates: vi.fn() }))
vi.mock('../apis/osrm', () => ({ route: vi.fn() }))

import { getRates } from '../apis/frankfurter'
import { geocode } from '../apis/nominatim'
import { getMonthlyClimate } from '../apis/openMeteo'
import { route } from '../apis/osrm'
import { getCountry } from '../apis/restCountries'
import { hotelsPostProcess, nearestAttractions } from './hotels'
import { keepNearby, overviewPostProcess } from './overview'

const trip: Trip = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile })
const ROMA = { lat: 41.9, lon: 12.5, nome: 'Roma' }
const noop = () => {}

beforeEach(() => vi.resetAllMocks())

describe('keepNearby', () => {
  it('descarta homónimos longe do centro', () => {
    expect(keepNearby({ lat: 41.9, lon: 12.5 }, ROMA)).toBeDefined()
    expect(keepNearby({ lat: 48.85, lon: 2.35 }, ROMA)).toBeUndefined() // Paris
    expect(keepNearby({ lat: 48.85, lon: 2.35 }, undefined)).toBeDefined()
    expect(keepNearby(undefined, ROMA)).toBeUndefined()
  })
})

describe('overviewPostProcess', () => {
  it('junta destino, clima, país, câmbio e atrações localizadas', async () => {
    vi.mocked(geocode).mockImplementation(async (q) =>
      q === 'Roma' ? ROMA : q.startsWith('Coliseu') ? { lat: 41.89, lon: 12.49, nome: 'x' } : { lat: 48.85, lon: 2.35, nome: 'homónimo longe' })
    vi.mocked(getMonthlyClimate).mockResolvedValue([{ mes: 1, tMax: 12, tMin: 4, chuvaMm: 70, diasChuva: 8 }])
    vi.mocked(getCountry).mockResolvedValue({ nome: 'Itália', codigo: 'IT', moedas: [{ codigo: 'USD', nome: 'Dólar' }], linguas: ['Italiano'], fusosHorarios: [] })
    vi.mocked(getRates).mockResolvedValue({ USD: 1.1, EUR: 1 })
    const r = await overviewPostProcess(overviewRoma, trip, noop)
    expect(r.extras.destino).toEqual(ROMA)
    expect(r.extras.clima).toHaveLength(1)
    expect(r.extras.pais?.codigo).toBe('IT')
    expect(r.extras.cambio).toEqual({ de: 'EUR', para: 'USD', taxa: 1.1 })
    expect(r.extras.atracoes.map((a) => a.nome)).toEqual(['Coliseu'])
    expect(r.melhorEpoca).toEqual(overviewRoma.melhorEpoca)
  })

  it('falhas nas APIs opcionais não impedem o módulo', async () => {
    vi.mocked(geocode).mockRejectedValue(new Error('rede'))
    vi.mocked(getMonthlyClimate).mockRejectedValue(new Error('x'))
    vi.mocked(getCountry).mockRejectedValue(new Error('x'))
    const r = await overviewPostProcess(overviewRoma, trip, noop)
    expect(r.extras).toEqual({ atracoes: [], clima: [] })
  })
})

describe('hotéis', () => {
  it('nearestAttractions ordena por distância', () => {
    const r = nearestAttractions({ lat: 41.9, lon: 12.5 }, [
      { nome: 'Longe', lat: 42.5, lon: 12.5 }, { nome: 'Perto', lat: 41.901, lon: 12.5 }, { nome: 'Médio', lat: 41.95, lon: 12.5 },
    ], 2)
    expect(r.map((a) => a.nome)).toEqual(['Perto', 'Médio'])
  })

  it('geocodifica hotéis e recalcula distâncias às atrações do planeador', async () => {
    const ov: OverviewData = { ...overviewRoma, extras: { destino: ROMA, clima: [], atracoes: [{ nome: 'Coliseu', lat: 41.89, lon: 12.49 }, { nome: 'Trevi', lat: 41.9, lon: 12.48 }] } }
    const t: Trip = { ...trip, modules: { overview: { data: ov, sources: [], generatedAt: '', model: '', inputsHash: '' } } }
    vi.mocked(geocode).mockImplementation(async (q) => (q.startsWith('Hotel Luxo') || q.startsWith('Via Y') ? undefined : { lat: 41.895, lon: 12.485, nome: q }))
    vi.mocked(route).mockResolvedValue({ minutos: 12, km: 0.9, estimado: false })
    const r = await hotelsPostProcess(hotelsRoma, t, noop)
    const barato = r.hoteis.find((h) => h.nome === 'Hotel Barato')!
    expect(barato.localizacao.lat).toBe(41.895)
    expect(barato.distanciaAtracoes).toHaveLength(2)
    expect(barato.distanciaAtracoes[0]).toMatchObject({ minutosAPe: 12, km: 0.9 })
    const luxo = r.hoteis.find((h) => h.nome === 'Hotel Luxo')!
    expect(luxo.localizacao.lat).toBeUndefined() // não localizado → mantém dados do modelo
    expect(luxo.distanciaAtracoes).toEqual([])
    expect(r.rankings).toEqual(hotelsRoma.rankings)
  })

  it('usa a morada como plano B quando o nome não é encontrado', async () => {
    vi.mocked(geocode).mockImplementation(async (q) => (q.startsWith('Via Y') ? { lat: 41.91, lon: 12.51, nome: q } : undefined))
    const r = await hotelsPostProcess(hotelsRoma, trip, noop)
    expect(r.hoteis.find((h) => h.nome === 'Hotel Luxo')?.localizacao.lat).toBe(41.91)
    expect(r.hoteis.find((h) => h.nome === 'Hotel Barato')?.localizacao.lat).toBeUndefined()
  })

  it('sem planeador gerado só geocodifica', async () => {
    vi.mocked(geocode).mockResolvedValue({ lat: 41.9, lon: 12.5, nome: 'x' })
    const r = await hotelsPostProcess(hotelsRoma, trip, noop)
    expect(r.hoteis.every((h) => h.localizacao.lat === 41.9)).toBe(true)
    expect(route).not.toHaveBeenCalled()
  })
})
