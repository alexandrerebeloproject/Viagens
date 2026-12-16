import type { LatLon } from '../geo'
import { TTL, cached, getJson } from './cache'

const MIN_INTERVAL_MS = 1100 // política do Nominatim: máx. 1 pedido/seg
let last = 0
let chain: Promise<unknown> = Promise.resolve()

/** Serializa pedidos e garante o intervalo mínimo entre eles. */
export function throttled<T>(fn: () => Promise<T>, interval = MIN_INTERVAL_MS): Promise<T> {
  const run = chain.then(async () => {
    const wait = last + interval - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    try {
      return await fn()
    } finally {
      last = Date.now()
    }
  })
  chain = run.catch(() => undefined)
  return run
}

interface NominatimHit { lat: string; lon: string; display_name: string }

/** Geocodifica texto livre (cache de 30 dias). Devolve undefined se não encontrar. */
export async function geocode(query: string): Promise<(LatLon & { nome: string }) | undefined> {
  const q = query.trim()
  if (!q) return undefined
  const key = `geo:${q.toLowerCase()}`
  const res = await cached(key, TTL.geocode, () =>
    throttled(async () => {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=pt&q=${encodeURIComponent(q)}`
      const hits = await getJson<NominatimHit[]>(url)
      return hits[0] ? { lat: Number(hits[0].lat), lon: Number(hits[0].lon), nome: hits[0].display_name } : null
    }),
  )
  return res ?? undefined
}
