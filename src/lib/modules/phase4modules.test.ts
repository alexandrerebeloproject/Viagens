import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTripObject, defaultProfile } from '../db'
import type { OverviewData } from '../schemas/overview'
import type { Trip } from '../types'
import { experiencesRoma, hotelsRoma, itineraryRoma, overviewRoma } from '@/test/fixtures/roma'

vi.mock('../apis/nominatim', () => ({ geocode: vi.fn() }))
vi.mock('../apis/osrm', () => ({ route: vi.fn() }))

import { geocode } from '../apis/nominatim'
import { route } from '../apis/osrm'
import { experiencesPostProcess } from './experiences'
import { hotelBaseCoords, itineraryPostProcess, knownPlaces, leg, recomputeDayTravel } from './itinerary'
import { itineraryPrompt, numeroDeDias } from '../prompts/itinerary'

const ROMA = { lat: 41.9, lon: 12.5, nome: 'Roma' }
const ov: OverviewData = { ...overviewRoma, extras: { destino: ROMA, clima: [], atracoes: [{ nome: 'Coliseu', lat: 41.8902, lon: 12.4922 }] } }
const mkTrip = (extra: Partial<Trip> = {}): Trip => ({
  ...createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, dataInicio: '2026-05-01', dataFim: '2026-05-02' }),
  modules: { overview: { data: ov, sources: [], generatedAt: '', model: '', inputsHash: '' } }, ...extra,
})
const noop = () => {}

beforeEach(() => { vi.resetAllMocks(); vi.mocked(route).mockResolvedValue({ minutos: 7, km: 0.5, estimado: false }) })

describe('prompts do itinerário', () => {
  it('número de dias: pelas datas, senão pela duração recomendada, senão 4', () => {
    expect(numeroDeDias(mkTrip())).toBe(2)
    expect(numeroDeDias(mkTrip({ dataInicio: undefined, dataFim: undefined }))).toBe(4) // overviewRoma.duracaoRecomendada.dias = 4
    expect(numeroDeDias(mkTrip({ dataInicio: undefined, dataFim: undefined, modules: {} }))).toBe(4)
    expect(numeroDeDias(mkTrip({ dataInicio: '2026-05-01', dataFim: '2026-07-30' }))).toBe(21) // máximo
  })
  it('o prompt contém os objetivos e as regras de otimização', () => {
    const p = itineraryPrompt(mkTrip())
    for (const t of ['MINIMIZAR', 'MAXIMIZAR', 'zona', 'filas', 'fecho', 'hotel base', 'plano alternativo para mau tempo', '2 dia(s)']) expect(p).toContain(t)
  })
  it('adapta ao perfil', () => {
    const t = mkTrip(); t.perfil = { ...t.perfil, criancas: 2, mobilidadeReduzida: true, ritmo: 'calmo' }
    const p = itineraryPrompt(t)
    expect(p).toContain('Mobilidade reduzida'); expect(p).toContain('crianças'); expect(p).toContain('3 a 4 atividades')
  })
})

describe('deslocações', () => {
  it('< 2 km vai a pé (rota OSRM); ≥ 2 km usa estimativa de transportes públicos', async () => {
    const a = { lat: 41.9, lon: 12.5 }
    expect(await leg(a, { lat: 41.905, lon: 12.5 })).toEqual({ modo: 'a pé', minutos: 7 })
    const longe = await leg(a, { lat: 41.95, lon: 12.5 }) // ≈ 5,5 km
    expect(longe.modo).toBe('transportes públicos')
    expect(longe.minutos).toBeGreaterThan(20)
    expect(route).toHaveBeenCalledTimes(1)
  })
  it('recomputeDayTravel substitui só os blocos com coordenadas e parte do hotel', async () => {
    const dia = {
      ...itineraryRoma.dias[0],
      blocos: [
        { ...itineraryRoma.dias[0].blocos[0], local: { nome: 'A', lat: 41.901, lon: 12.5 }, deslocacaoAnterior: { modo: 'metro', minutos: 99 } },
        { ...itineraryRoma.dias[0].blocos[1], local: { nome: 'sem coords' }, deslocacaoAnterior: { modo: 'a pé', minutos: 11 } },
        { ...itineraryRoma.dias[0].blocos[2], local: { nome: 'B', lat: 41.95, lon: 12.5 }, deslocacaoAnterior: { modo: 'a pé', minutos: 11 } },
      ],
    }
    const r = await recomputeDayTravel(dia, { lat: 41.9, lon: 12.5 })
    expect(r.blocos[0].deslocacaoAnterior).toMatchObject({ modo: 'a pé', minutos: 7 }) // do hotel
    expect(r.blocos[1].deslocacaoAnterior.minutos).toBe(11) // sem coordenadas → mantém
    expect(r.blocos[2].deslocacaoAnterior.modo).toBe('transportes públicos') // A→B ≈ 5,4 km
  })
  it('sem origem (sem hotel) o primeiro bloco mantém o valor do modelo', async () => {
    const dia = { ...itineraryRoma.dias[0], blocos: [{ ...itineraryRoma.dias[0].blocos[0], local: { nome: 'A', lat: 41.9, lon: 12.5 } }] }
    expect((await recomputeDayTravel(dia)).blocos[0].deslocacaoAnterior.minutos).toBe(10)
  })
})

describe('coordenadas conhecidas', () => {
  it('juntam atrações, experiências e hotéis', () => {
    const t = mkTrip()
    t.modules.experiences = { data: { ...experiencesRoma, experiencias: [{ ...experiencesRoma.experiencias[0], local: { nome: 'Gianicolo', lat: 41.89, lon: 12.46 } }] }, sources: [], generatedAt: '', model: '', inputsHash: '' }
    t.modules.hotels = { data: { ...hotelsRoma, hoteis: [{ ...hotelsRoma.hoteis[2], localizacao: { nome: 'x', lat: 41.9, lon: 12.49 } }] }, sources: [], generatedAt: '', model: '', inputsHash: '' }
    const k = knownPlaces(t)
    expect(k.get('coliseu')).toBeDefined()
    expect(k.get('gianicolo')).toEqual({ lat: 41.89, lon: 12.46 })
    expect(hotelBaseCoords(t, ' hotel família ')).toEqual({ lat: 41.9, lon: 12.49 })
    expect(hotelBaseCoords(t, 'Inexistente')).toBeUndefined()
    expect(hotelBaseCoords(t, undefined)).toBeUndefined()
  })
})

describe('itineraryPostProcess', () => {
  it('reutiliza coordenadas conhecidas, geocodifica o resto e descarta homónimos distantes', async () => {
    vi.mocked(geocode).mockImplementation(async (q) => (q.startsWith('Fórum') ? { lat: 41.8925, lon: 12.4853, nome: 'x' } : q.startsWith('Almoço') ? { lat: 48.85, lon: 2.35, nome: 'Paris' } : undefined))
    const r = await itineraryPostProcess({ ...itineraryRoma, dias: [itineraryRoma.dias[0]] }, mkTrip(), noop)
    const [coliseu, almoco, forum] = r.dias[0].blocos
    expect(coliseu.local.lat).toBe(41.8902) // conhecido: não geocodificou
    expect(forum.local.lat).toBe(41.8925)
    expect(almoco.local.lat).toBeUndefined() // Paris está longe → descartado
    expect(geocode).not.toHaveBeenCalledWith('Coliseu, Roma')
    expect(r.dias[0].blocos[1].deslocacaoAnterior.minutos).toBe(5) // sem coords: mantém
    expect(r.hotelBase).toEqual(itineraryRoma.hotelBase)
  })
  it('falhas de geocodificação não impedem o módulo', async () => {
    vi.mocked(geocode).mockRejectedValue(new Error('rede'))
    const r = await itineraryPostProcess(itineraryRoma, mkTrip(), noop)
    expect(r.dias).toHaveLength(2)
  })
})

describe('experiencesPostProcess', () => {
  it('acrescenta coordenadas às experiências localizadas', async () => {
    vi.mocked(geocode).mockImplementation(async (q) => (q.startsWith('Gianicolo') ? { lat: 41.89, lon: 12.46, nome: 'x' } : undefined))
    const r = await experiencesPostProcess(experiencesRoma, mkTrip(), noop)
    expect(r.experiencias[0].local).toMatchObject({ lat: 41.89, lon: 12.46 })
    expect(r.experiencias[1].local.lat).toBeUndefined()
    expect(r.melhorRelacaoPrecoExperiencia).toEqual(experiencesRoma.melhorRelacaoPrecoExperiencia)
  })
})
