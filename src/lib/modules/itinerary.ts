import { geocode } from '../apis/nominatim'
import { route } from '../apis/osrm'
import { estimateTransitMinutes, haversineKm, type LatLon } from '../geo'
import type { ModuleDef } from '../llm/runModule'
import { itineraryPrompt } from '../prompts/itinerary'
import type { ExperiencesData } from '../schemas/experiences'
import type { HotelsData } from '../schemas/hotels'
import { ItinerarySchema, type Bloco, type Dia, type ItineraryData } from '../schemas/itinerary'
import type { OverviewData } from '../schemas/overview'
import type { Trip } from '../types'
import { findHotel } from '../hotelsView'
import { keepNearby } from './overview'

export const LIMITE_A_PE_KM = 2

const norm = (s: string) => s.trim().toLowerCase()

/** Coordenadas já conhecidas (planeador, experiências, hotéis) para evitar geocodificar de novo. */
export function knownPlaces(trip: Trip): Map<string, LatLon> {
  const m = new Map<string, LatLon>()
  const ov = trip.modules.overview?.data as OverviewData | undefined
  ov?.extras?.atracoes?.forEach((a) => m.set(norm(a.nome), a))
  const ex = trip.modules.experiences?.data as ExperiencesData | undefined
  ex?.experiencias.forEach((e) => { if (e.local.lat != null && e.local.lon != null) { m.set(norm(e.nome), { lat: e.local.lat, lon: e.local.lon }); m.set(norm(e.local.nome), { lat: e.local.lat, lon: e.local.lon }) } })
  const h = trip.modules.hotels?.data as HotelsData | undefined
  h?.hoteis.forEach((x) => { if (x.localizacao.lat != null && x.localizacao.lon != null) m.set(norm(x.nome), { lat: x.localizacao.lat, lon: x.localizacao.lon }) })
  return m
}

export function hotelBaseCoords(trip: Trip, nome?: string): LatLon | undefined {
  const h = trip.modules.hotels?.data as HotelsData | undefined
  if (!h || !nome) return undefined
  const f = findHotel(h.hoteis, nome)
  return f?.localizacao.lat != null && f.localizacao.lon != null ? { lat: f.localizacao.lat, lon: f.localizacao.lon } : undefined
}

export const temCoords = (b: Bloco): b is Bloco & { local: { lat: number; lon: number } } => b.local.lat != null && b.local.lon != null

/** Deslocação entre dois pontos: a pé (rota OSRM) se < 2 km, senão estimativa de transportes públicos. */
export async function leg(a: LatLon, b: LatLon): Promise<{ modo: string; minutos: number }> {
  const km = haversineKm(a, b)
  if (km < LIMITE_A_PE_KM) {
    const r = await route(a, b, 'foot')
    return { modo: 'a pé', minutos: r.minutos }
  }
  return { modo: 'transportes públicos', minutos: estimateTransitMinutes(km) }
}

/** Recalcula os tempos de deslocação de um dia a partir das coordenadas dos blocos. */
export async function recomputeDayTravel(dia: Dia, origem?: LatLon): Promise<Dia> {
  const blocos: Bloco[] = []
  let anterior: LatLon | undefined = origem
  for (const b of dia.blocos) {
    if (temCoords(b) && anterior) {
      const l = await leg(anterior, b.local)
      blocos.push({ ...b, deslocacaoAnterior: { ...b.deslocacaoAnterior, modo: l.modo, minutos: l.minutos } })
    } else {
      blocos.push(b)
    }
    anterior = temCoords(b) ? b.local : anterior
  }
  return { ...dia, blocos }
}

export async function itineraryPostProcess(data: ItineraryData, trip: Trip, progress: (m: string) => void): Promise<ItineraryData> {
  const center = (trip.modules.overview?.data as OverviewData | undefined)?.extras?.destino
  const known = knownPlaces(trip)
  const total = data.dias.reduce((s, d) => s + d.blocos.length, 0)
  let feito = 0

  const dias: Dia[] = []
  for (const dia of data.dias) {
    const blocos: Bloco[] = []
    for (const b of dia.blocos) {
      feito++
      let pos: LatLon | undefined = b.local.lat != null && b.local.lon != null ? { lat: b.local.lat, lon: b.local.lon } : undefined
      pos ??= known.get(norm(b.local.nome)) ?? known.get(norm(b.atividade))
      if (!pos) {
        progress(`A localizar o itinerário (${feito}/${total})…`)
        pos = keepNearby(await geocode(`${b.local.nome || b.atividade}, ${trip.destino}`).catch(() => undefined), center)
      }
      blocos.push(pos ? { ...b, local: { ...b.local, lat: pos.lat, lon: pos.lon } } : b)
    }
    dias.push({ ...dia, blocos })
  }

  progress('A calcular deslocações…')
  const base = hotelBaseCoords(trip, data.hotelBase?.nome)
  const recalculados: Dia[] = []
  for (const d of dias) recalculados.push(await recomputeDayTravel(d, base))
  return { ...data, dias: recalculados }
}

export const itineraryDef: ModuleDef<ItineraryData> = {
  key: 'itinerary',
  schema: ItinerarySchema,
  dependsOn: ['overview', 'hotels', 'experiences', 'transport'],
  prompt: (trip) => itineraryPrompt(trip),
  postProcess: itineraryPostProcess,
}
