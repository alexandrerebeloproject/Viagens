import { estimateWalkMinutes, haversineKm, type LatLon } from '../geo'
import { TTL, cached, getJson } from './cache'

export type RouteMode = 'foot' | 'car'

// O servidor demo do projeto OSRM só tem o perfil de carro; a FOSSGIS (routing.openstreetmap.de)
// disponibiliza perfis reais a pé e de carro com a mesma API. O segmento "driving" no URL é uma
// peculiaridade desse serviço (o perfil verdadeiro vem do prefixo routed-foot / routed-car).
const HOST: Record<RouteMode, string> = {
  foot: 'https://routing.openstreetmap.de/routed-foot',
  car: 'https://routing.openstreetmap.de/routed-car',
}

export interface RouteResult { minutos: number; km: number; estimado: boolean }

interface OsrmResponse { code: string; routes?: { duration: number; distance: number }[] }

export async function route(a: LatLon, b: LatLon, mode: RouteMode = 'foot'): Promise<RouteResult> {
  const r = (n: number) => n.toFixed(5)
  const coords = `${r(a.lon)},${r(a.lat)};${r(b.lon)},${r(b.lat)}`
  try {
    return await cached(`osrm:${mode}:${coords}`, TTL.geocode, async () => {
      const j = await getJson<OsrmResponse>(`${HOST[mode]}/route/v1/driving/${coords}?overview=false`)
      const rt = j.routes?.[0]
      if (j.code !== 'Ok' || !rt) throw new Error('sem rota')
      return { minutos: Math.max(1, Math.round(rt.duration / 60)), km: rt.distance / 1000, estimado: false }
    })
  } catch {
    return estimateRoute(a, b, mode)
  }
}

/** Estimativa por distância em linha reta quando o serviço de rotas falha. */
export function estimateRoute(a: LatLon, b: LatLon, mode: RouteMode): RouteResult {
  const km = haversineKm(a, b)
  const minutos = mode === 'foot' ? estimateWalkMinutes(km) : Math.max(1, Math.round((km * 1.3 * 60) / 30))
  return { minutos, km, estimado: true }
}
