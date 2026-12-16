import { TTL, cached, getJson } from './apis/cache'

interface Resumo { thumbnail?: { source: string }; originalimage?: { source: string } }

/** Nome da cidade a pesquisar: «Roma, Itália» → «Roma». */
export const nomeParaFoto = (destino: string) => destino.split(/[,→(]/)[0].trim()

/** Foto do destino (Wikipédia, sem chave de API). Devolve undefined se não houver ou sem ligação. */
export async function fotoDestino(destino: string): Promise<string | undefined> {
  const nome = nomeParaFoto(destino)
  if (!nome) return undefined
  const r = await cached<{ url?: string }>(`foto:${nome.toLowerCase()}`, TTL.geocode, async () => {
    for (const lang of ['pt', 'en']) {
      try {
        const d = await getJson<Resumo>(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(nome.replace(/ /g, '_'))}`)
        const src = d.thumbnail?.source
        if (src) return { url: src.replace(/\/\d+px-/, '/960px-') }
      } catch (e) {
        if (!/HTTP 404/.test((e as Error).message)) throw e // offline: não guardar em cache
      }
    }
    return {}
  })
  return r.url
}
