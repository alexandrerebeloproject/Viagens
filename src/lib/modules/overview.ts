import { getMonthlyClimate } from '../apis/openMeteo'
import { getRates } from '../apis/frankfurter'
import { geocode } from '../apis/nominatim'
import { getCountry } from '../apis/restCountries'
import { haversineKm, type LatLon } from '../geo'
import type { ModuleDef } from '../llm/runModule'
import { overviewPrompt } from '../prompts/overview'
import { OverviewSchema, type Overview, type OverviewData, type OverviewExtras } from '../schemas/overview'
import type { Trip } from '../types'

const MAX_ATTRACTIONS = 8
export const MAX_DISTANCE_KM = 80

/** Descarta resultados de geocodificação demasiado longe do centro do destino (homónimos). */
export function keepNearby<T extends LatLon>(hit: T | undefined, center: LatLon | undefined, maxKm = MAX_DISTANCE_KM): T | undefined {
  if (!hit) return undefined
  if (!center) return hit
  return haversineKm(hit, center) <= maxKm ? hit : undefined
}

export async function overviewPostProcess(data: Overview, trip: Trip, progress: (m: string) => void): Promise<OverviewData> {
  const extras: OverviewExtras = { atracoes: [], clima: [] }

  progress('A localizar o destino…')
  extras.destino = await geocode(trip.destino).catch(() => undefined)
  const center = extras.destino

  const [clima, pais] = await Promise.allSettled([
    center ? getMonthlyClimate(center.lat, center.lon) : Promise.resolve([]),
    getCountry(data.pais),
  ])
  if (clima.status === 'fulfilled') extras.clima = clima.value
  if (pais.status === 'fulfilled') extras.pais = pais.value

  const local = extras.pais?.moedas[0]?.codigo
  if (local && local !== trip.moeda) {
    try {
      const rates = await getRates(trip.moeda)
      if (rates[local]) extras.cambio = { de: trip.moeda, para: local, taxa: rates[local] }
    } catch { /* câmbio é opcional */ }
  }

  const alvo = data.atracoesImperdiveis.slice(0, MAX_ATTRACTIONS)
  for (let i = 0; i < alvo.length; i++) {
    progress(`A localizar atrações (${i + 1}/${alvo.length})…`)
    const hit = keepNearby(await geocode(`${alvo[i].nome}, ${trip.destino}`).catch(() => undefined), center)
    if (hit) extras.atracoes.push({ nome: alvo[i].nome, lat: hit.lat, lon: hit.lon })
  }
  return { ...data, extras }
}

export const overviewDef: ModuleDef<Overview, OverviewData> = {
  key: 'overview',
  schema: OverviewSchema,
  prompt: (trip) => overviewPrompt(trip),
  postProcess: overviewPostProcess,
}
