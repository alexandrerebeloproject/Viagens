import { geocode } from '../apis/nominatim'
import { route } from '../apis/osrm'
import { mapLimit } from '../async'
import { haversineKm, estimateWalkMinutes, type LatLon } from '../geo'
import type { ModuleDef } from '../llm/runModule'
import { hotelsPrompt } from '../prompts/hotels'
import { HotelsSchema, type Hotel, type HotelsData } from '../schemas/hotels'
import type { OverviewData } from '../schemas/overview'
import type { Trip } from '../types'
import { keepNearby } from './overview'

export interface NamedPoint extends LatLon { nome: string }

/** As `n` atrações mais próximas de um ponto, por distância em linha reta (função pura). */
export function nearestAttractions(from: LatLon, atracoes: NamedPoint[], n = 5): (NamedPoint & { km: number })[] {
  return atracoes.map((a) => ({ ...a, km: haversineKm(from, a) })).sort((a, b) => a.km - b.km).slice(0, n)
}

const round1 = (n: number) => Math.round(n * 10) / 10

export async function hotelsPostProcess(data: HotelsData, trip: Trip, progress: (m: string) => void): Promise<HotelsData> {
  const ov = trip.modules.overview?.data as OverviewData | undefined
  const center = ov?.extras?.destino
  const atracoes = ov?.extras?.atracoes ?? []

  const hoteis: Hotel[] = []
  for (let i = 0; i < data.hoteis.length; i++) {
    const h = data.hoteis[i]
    progress(`A localizar hotéis (${i + 1}/${data.hoteis.length})…`)
    let hit = keepNearby(await geocode(`${h.nome}, ${trip.destino}`).catch(() => undefined), center)
    if (!hit && h.localizacao.morada) hit = keepNearby(await geocode(`${h.localizacao.morada}, ${trip.destino}`).catch(() => undefined), center)
    hoteis.push(hit ? { ...h, localizacao: { ...h.localizacao, lat: hit.lat, lon: hit.lon } } : h)
  }

  if (atracoes.length) {
    progress('A calcular distâncias às atrações…')
    const out = await mapLimit(hoteis, 3, async (h): Promise<Hotel> => {
      const { lat, lon } = h.localizacao
      if (lat == null || lon == null) return h
      const near = nearestAttractions({ lat, lon }, atracoes, 5)
      const dist = await Promise.all(near.map(async (a, idx) => {
        if (idx < 3) {
          const r = await route({ lat, lon }, a, 'foot')
          return { atracao: a.nome, km: round1(r.km), minutosAPe: r.minutos }
        }
        return { atracao: a.nome, km: round1(a.km), minutosAPe: estimateWalkMinutes(a.km) }
      }))
      return { ...h, distanciaAtracoes: dist }
    })
    return { ...data, hoteis: out }
  }
  return { ...data, hoteis }
}

export const hotelsDef: ModuleDef<HotelsData> = {
  key: 'hotels',
  schema: HotelsSchema,
  dependsOn: ['overview'],
  prompt: (trip) => hotelsPrompt(trip),
  postProcess: hotelsPostProcess,
}
