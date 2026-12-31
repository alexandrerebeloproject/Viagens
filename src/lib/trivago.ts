/** Preços reais pelo serviço público da trivago (https://mcp.trivago.com), que aceita pedidos do browser e não pede chave. */
import { z } from 'zod'
import { safeHttpsUrl } from './deeplinks'
import { noitesDa, quartosDa } from './escolhas'
import { daysUntil } from './format'
import { norm } from './nomes'
import type { Trip } from './types'

export const TRIVAGO_URL = 'https://mcp.trivago.com/mcp'
const MAX_QUARTOS = 6

export interface OfertaTrivago { site: string; total: number; url: string; condicoes?: string }
export interface ResultadoTrivago { hotel: string; local: string; ofertas: OfertaTrivago[] }

/** Sites que já têm um lugar próprio no quadro de preços. */
const SITE_CONHECIDO: Record<string, string> = { 'booking.com': 'booking', expedia: 'expedia', 'expedia.com': 'expedia', 'hotels.com': 'hotels', 'trivago book & go': 'trivago' }
const CONDICOES: Record<string, string> = {
  breakfastIncluded: 'Pequeno-almoço incluído', roomOnly: 'Sem pequeno-almoço', freeCancellation: 'Cancelamento grátis',
  nonRefundable: 'Não reembolsável', payAtProperty: 'Paga no hotel',
}

const Resposta = z.object({
  accommodations: z.array(z.object({
    accommodation_name: z.string(),
    country_city: z.string().catch(''),
    deals: z.array(z.object({
      advertiser: z.string(), price_per_stay: z.string(), currency: z.string(), deal_url: z.string(),
      price_attributes: z.array(z.object({ id: z.string() })).catch([]),
    })).catch([]),
  })),
})

/** «1,632€» → 1632 (os milhares podem vir com vírgula, ponto ou espaço). */
export function lerValor(texto: string): number | undefined {
  let s = texto.replace(/[^\d.,]/g, '')
  s = /^\d{1,3}([.,]\d{3})+$/.test(s) ? s.replace(/[.,]/g, '') : s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')
  const n = Number(s)
  return s && Number.isFinite(n) && n > 0 ? n : undefined
}

/** Porque não se pode pesquisar agora (undefined = pode). */
export function impedimento(trip: Trip, agora = new Date()): string | undefined {
  if (!trip.dataInicio || !trip.dataFim) return 'Define as datas da viagem para ir buscar preços.'
  if ((daysUntil(trip.dataInicio, agora) ?? 0) < 0) return 'As datas da viagem já passaram.'
  if (trip.dataFim <= trip.dataInicio) return 'A viagem precisa de pelo menos uma noite.'
  if (quartosDa(trip) > MAX_QUARTOS) return `A trivago só pesquisa até ${MAX_QUARTOS} quartos.`
  if (trip.perfil.criancas > 0 && trip.idadesCriancas?.length !== trip.perfil.criancas) return 'Indica a idade de cada criança: o preço depende disso.'
  return undefined
}

function argumentos(trip: Trip, nome: string, moeda: string) {
  const { adultos, criancas } = trip.perfil
  return {
    query: `${nome}, ${trip.destino}`, arrival: trip.dataInicio, departure: trip.dataFim,
    adults: adultos, rooms: quartosDa(trip),
    ...(criancas > 0 ? { children: criancas, children_ages: trip.idadesCriancas!.join('-') } : {}),
    country: 'PT', currency: moeda, language: 'PT_PT',
  }
}

/** A resposta vem em JSON ou, pelo protocolo, numa sequência de eventos «data:». */
function ler(corpo: string): unknown {
  const linhas = corpo.split('\n').filter((l) => l.startsWith('data:'))
  return JSON.parse(linhas.length ? linhas[linhas.length - 1].slice(5) : corpo)
}

export async function precosTrivago(trip: Trip, nome: string, moeda: string, pedir: typeof fetch = fetch): Promise<ResultadoTrivago> {
  const falta = impedimento(trip)
  if (falta) throw new Error(falta)
  let resultado: { isError?: boolean; structuredContent?: unknown }
  try {
    const res = await pedir(TRIVAGO_URL, {
      method: 'POST', signal: AbortSignal.timeout(30_000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'trivago-accommodation-search', arguments: argumentos(trip, nome, moeda) } }),
    })
    if (!res.ok) throw new Error(String(res.status))
    resultado = (ler(await res.text()) as { result: typeof resultado }).result
  } catch {
    throw new Error('Não foi possível contactar a trivago. Tenta mais tarde ou escreve os preços à mão.')
  }
  if (!resultado || resultado.isError) throw new Error('A trivago não aceitou esta pesquisa.')
  const dados = Resposta.safeParse(resultado.structuredContent)
  const hotel = dados.success ? dados.data.accommodations[0] : undefined
  if (!hotel) throw new Error('A trivago não encontrou este hotel.')

  // Uma oferta por site (a mais barata), na moeda pedida e só com ligações https.
  const porSite = new Map<string, OfertaTrivago>()
  for (const d of hotel.deals) {
    const total = lerValor(d.price_per_stay), url = safeHttpsUrl(d.deal_url)
    if (total == null || !url || d.currency !== moeda) continue
    const site = SITE_CONHECIDO[d.advertiser.toLowerCase()] ?? d.advertiser
    const condicoes = d.price_attributes.map((a) => CONDICOES[a.id]).filter(Boolean).join(' · ')
    const atual = porSite.get(site)
    if (!atual || total < atual.total) porSite.set(site, { site, total, url, ...(condicoes ? { condicoes } : {}) })
  }
  if (!porSite.size) throw new Error('Sem ofertas para estas datas (pode estar esgotado ou ainda sem preços).')
  return { hotel: hotel.accommodation_name, local: hotel.country_city, ofertas: [...porSite.values()] }
}

/** Preço por quarto e por noite, que é como a app guarda os preços. */
export const porQuartoNoite = (total: number, trip: Trip) => Math.round((total / (noitesDa(trip) * quartosDa(trip))) * 10000) / 10000

const GENERICAS = new Set(['hotel', 'hostel', 'the', 'resort', 'apartamentos', 'apartments'])

/** O hotel encontrado é claramente o pedido? Se não, pergunta-se antes de guardar os preços. */
export function mesmoHotel(pedido: string, encontrado: string, destino: string): boolean {
  if (norm(pedido) === norm(encontrado)) return true
  const lugar = new Set(norm(destino).split(' '))
  const palavras = norm(pedido).split(' ').filter((w) => w.length > 1 && !GENERICAS.has(w) && !lugar.has(w))
  const tem = new Set(norm(encontrado).split(' '))
  return palavras.length > 0 && palavras.every((w) => tem.has(w))
}
