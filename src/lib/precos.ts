/** Comparação de preços entre sites: o utilizador regista o que vê em cada um e a app compara. */
import { bookingUrl, expediaUrl, hotelPaginaUrl, hotelsComUrl, siteOficialUrl, tripLinkParams, trivagoUrl } from './deeplinks'
import { mesmaCoisa, norm } from './nomes'
import type { PrecoVisto, SitePreco, Trip } from './types'

export const SITES: { id: SitePreco; label: string }[] = [
  { id: 'booking', label: 'Booking.com' },
  { id: 'trivago', label: 'Trivago' },
  { id: 'google', label: 'Google Hotéis' },
  { id: 'expedia', label: 'Expedia' },
  { id: 'hotels', label: 'Hotels.com' },
  { id: 'outro', label: 'Site do hotel' },
]
export const rotuloSite = (id: SitePreco) => SITES.find((s) => s.id === id)!.label

export function urlsDoHotel(trip: Trip, nome: string): Record<SitePreco, string> {
  const base = tripLinkParams(trip)
  const lp = { ...base, destino: `${nome}, ${trip.destino}` }
  return {
    booking: bookingUrl(lp), trivago: trivagoUrl(lp), google: hotelPaginaUrl(nome, base),
    expedia: expediaUrl(lp), hotels: hotelsComUrl(lp), outro: siteOficialUrl(nome, trip.destino),
  }
}

/** Datas e hóspedes a que um preço diz respeito: se mudarem, o preço deixa de servir para comparar. */
export const paraDaViagem = (t: Trip) => `${t.dataInicio ?? ''}/${t.dataFim ?? ''}/${t.perfil.adultos}+${t.perfil.criancas}`

/** Nome igual primeiro; só depois o parecido (as listas geradas variam um pouco os nomes). */
function chaveDe(mapa: Record<string, PrecoVisto>, nome: string): string | undefined {
  const chaves = Object.keys(mapa)
  return chaves.find((k) => norm(k) === norm(nome)) ?? chaves.find((k) => mesmaCoisa(k, nome))
}

export interface PrecoNoSite { site: SitePreco; valor: number; em: string; atual: boolean }

export function precosDoHotel(trip: Trip, nome: string): PrecoNoSite[] {
  const mapa = trip.precosVistos ?? {}
  const k = chaveDe(mapa, nome)
  if (!k) return []
  const v = mapa[k]
  if (!v.sites) return [{ site: 'outro', valor: v.valor, em: v.em, atual: true }]
  const para = paraDaViagem(trip)
  return SITES.flatMap(({ id }) => {
    const p = v.sites![id]
    return p ? [{ site: id, valor: p.valor, em: p.em, atual: !p.para || p.para === para }] : []
  })
}

/** O mais barato entre os preços vistos para as datas atuais. */
export function melhorPreco(lista: PrecoNoSite[]): PrecoNoSite | undefined {
  return lista.filter((p) => p.atual).sort((a, b) => a.valor - b.valor)[0]
}

export const precoVisto = (trip: Trip, nome: string): number | undefined => melhorPreco(precosDoHotel(trip, nome))?.valor

/** Guarda (ou apaga, com `undefined`) o preço por noite visto num site e atualiza a escolha desse hotel. */
export function registarPreco(trip: Trip, nome: string, site: SitePreco, valor: number | undefined, agora = new Date()): Partial<Trip> {
  const mapa = { ...(trip.precosVistos ?? {}) }
  const k = chaveDe(mapa, nome) ?? nome
  const antes = mapa[k]
  const sites: NonNullable<PrecoVisto['sites']> = { ...(antes?.sites ?? (antes ? { outro: { valor: antes.valor, em: antes.em } } : {})) }
  if (valor == null) delete sites[site]
  else sites[site] = { valor: Math.round(valor * 100) / 100, em: agora.toISOString(), para: paraDaViagem(trip) }
  const todos = Object.values(sites)
  if (todos.length) {
    const min = todos.reduce((a, b) => (b.valor < a.valor ? b : a))
    mapa[k] = { valor: min.valor, em: min.em, sites }
  } else delete mapa[k]

  const melhor = precoVisto({ ...trip, precosVistos: mapa }, nome)
  const escolhas = trip.escolhas?.map((e) => {
    // Não mexe em reservas nem em preços que a pessoa escreveu à mão.
    if (e.categoria !== 'hotel' || e.unidade !== 'noite' || e.reservado || !mesmaCoisa(e.nome, nome)) return e
    if (e.precoAjustado && !e.precoDoSite) return e
    if (melhor != null) return { ...e, preco: melhor, precoAjustado: true, precoDoSite: true }
    if (!e.precoDoSite) return e
    const estimado = e.estimativa ? Math.round((e.estimativa.min + e.estimativa.max) / 2) : 0
    return { ...e, preco: estimado, precoAjustado: false, precoDoSite: false }
  })
  return { precosVistos: mapa, ...(escolhas ? { escolhas } : {}) }
}

/** Lê «1 234,50 €», «1.234» ou «89.9». `null` = campo vazio; `undefined` = não é um preço. */
export function lerPreco(txt: string): number | null | undefined {
  let s = txt.replace(/[€$£\s]/g, '')
  if (!s) return null
  const virgula = s.lastIndexOf(','), ponto = s.lastIndexOf('.')
  if (virgula >= 0 && ponto >= 0) s = virgula > ponto ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  else if (virgula >= 0) s = s.replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) && n > 0 ? n : undefined
}
