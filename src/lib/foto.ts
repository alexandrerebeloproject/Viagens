import { TTL, cached, getJson } from './apis/cache'

interface Resumo { thumbnail?: { source: string } }

/** Nome da cidade a pesquisar: «Roma, Itália» → «Roma». */
export const nomeParaFoto = (destino: string) => destino.split(/[,→(]/)[0].trim()

/** Foto de um artigo da Wikipédia (sem chave de API), na largura pedida. Undefined se não houver ou sem ligação. */
export async function fotoWiki(titulo: string, largura = 960): Promise<string | undefined> {
  const nome = titulo.trim()
  if (!nome) return undefined
  const r = await cached<{ url?: string }>(`foto:${largura}:${nome.toLowerCase()}`, TTL.geocode, async () => {
    for (const lang of ['pt', 'en']) {
      try {
        const d = await getJson<Resumo>(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(nome.replace(/ /g, '_'))}`)
        const src = d.thumbnail?.source
        if (src) return { url: src.replace(/\/\d+px-/, `/${largura}px-`) }
      } catch (e) {
        if (!/HTTP 404/.test((e as Error).message)) throw e // offline: não guardar em cache
      }
    }
    return {}
  })
  return r.url
}

export const fotoDestino = (destino: string) => {
  const n = nomeParaFoto(destino)
  return n ? fotoWiki(n, 960) : Promise.resolve(undefined)
}

/** Paisagens para os fundos (artigos da Wikipédia com boas fotos); roda por dia. */
export const CENARIOS = ['Lake Bled', 'Moraine Lake', 'Plitvice Lakes National Park', 'Lofoten', 'Dolomites', 'Banff National Park', 'Santorini', 'Algarve']
export const cenarioDoDia = (agora = new Date(), desvio = 0) => CENARIOS[(Math.floor(agora.getTime() / 86400000) + desvio) % CENARIOS.length]
export const fotoCenario = (desvio = 0) => fotoWiki(cenarioDoDia(new Date(), desvio), 1920)
