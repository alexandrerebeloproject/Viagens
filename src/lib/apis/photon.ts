import { getJson } from './cache'

interface PhotonFeature { properties: { name?: string; country?: string; state?: string; type?: string } }

/** Sugestões de cidades para autocompletar (Photon/Komoot, feito para isto; o Nominatim proíbe autocompletar). */
export async function sugerirCidades(q: string, signal?: AbortSignal): Promise<string[]> {
  const t = q.trim()
  if (t.length < 3) return []
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(t)}&limit=6&layer=city&layer=locality`
  const r = await getJson<{ features: PhotonFeature[] }>(url, signal)
  const nomes = r.features.map((f) => [f.properties.name, f.properties.country].filter(Boolean).join(', ')).filter(Boolean)
  return [...new Set(nomes)]
}
