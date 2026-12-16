/** Links diretos pré-preenchidos para sites de reservas. Usam só parâmetros públicos de pesquisa;
 *  quando o formato exige identificadores internos, caem para uma pesquisa genérica no Google. */

export interface LinkParams {
  destino: string
  origem?: string
  checkin?: string // YYYY-MM-DD
  checkout?: string
  adultos?: number
  criancas?: number
  iataOrigem?: string
  iataDestino?: string
}
export interface DeepLink { id: string; label: string; url: string }

const e = encodeURIComponent
const google = (q: string) => `https://www.google.com/search?q=${e(q)}`
const siteSearch = (site: string, q: string) => google(`site:${site} ${q}`)

/** YYYY-MM-DD → AAMMDD (Skyscanner). */
export function toSkyscannerDate(iso: string): string {
  return iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10)
}

export function bookingUrl(p: LinkParams): string {
  const q = new URLSearchParams({ ss: p.destino, group_adults: String(p.adultos ?? 2), group_children: String(p.criancas ?? 0), no_rooms: '1' })
  if (p.checkin) q.set('checkin', p.checkin)
  if (p.checkout) q.set('checkout', p.checkout)
  return `https://www.booking.com/searchresults.pt-pt.html?${q}`
}

export function googleHotelsUrl(p: LinkParams): string {
  const datas = p.checkin && p.checkout ? ` de ${p.checkin} a ${p.checkout}` : ''
  return `https://www.google.com/travel/search?q=${e(`hotéis em ${p.destino}${datas}`)}`
}

export function skyscannerUrl(p: LinkParams): string {
  const o = p.iataOrigem?.trim().toLowerCase()
  const d = p.iataDestino?.trim().toLowerCase()
  if (!o || !d) return 'https://www.skyscanner.pt/'
  let path = `https://www.skyscanner.pt/transporte/voos/${o}/${d}/`
  if (p.checkin) path += `${toSkyscannerDate(p.checkin)}/`
  if (p.checkin && p.checkout) path += `${toSkyscannerDate(p.checkout)}/`
  const q = new URLSearchParams({ adultsv2: String(p.adultos ?? 1), childrenv2: '' })
  if (!p.criancas) q.delete('childrenv2')
  return `${path}?${q}`
}

export function googleFlightsUrl(p: LinkParams): string {
  const data = p.checkin ? ` em ${p.checkin}` : ''
  const volta = p.checkout ? ` regresso ${p.checkout}` : ''
  return `https://www.google.com/travel/flights?q=${e(`Voos de ${p.origem ?? ''} para ${p.destino}${data}${volta}`.replace(/\s+/g, ' '))}`
}

export function rome2rioUrl(p: LinkParams): string {
  return p.origem ? `https://www.rome2rio.com/map/${e(p.origem)}/${e(p.destino)}` : `https://www.rome2rio.com/`
}

export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${e(query)}`
}

export function mapsDirectionsUrl(origin: string, destination: string, mode: 'transit' | 'walking' | 'driving' = 'transit'): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${e(origin)}&destination=${e(destination)}&travelmode=${mode}`
}

export const getYourGuideUrl = (q: string) => `https://www.getyourguide.pt/s/?q=${e(q)}`
export const civitatisUrl = (q: string) => `https://www.civitatis.com/pt/busca/?q=${e(q)}`
export const viatorUrl = (q: string) => `https://www.viator.com/searchResults/all?text=${e(q)}`
export const tripAdvisorUrl = (q: string) => `https://www.tripadvisor.pt/Search?q=${e(q)}`
export const theForkUrl = (q: string) => `https://www.thefork.pt/search?queryText=${e(q)}`

/** YYYY-MM-DD → DD/MM/AAAA, para pesquisas em texto. */
const pt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const quando = (p: LinkParams, comVolta = true) =>
  p.checkin ? ` ${pt(p.checkin)}${comVolta && p.checkout ? ` a ${pt(p.checkout)}` : ''}` : ''

export function hotelLinks(p: LinkParams): DeepLink[] {
  return [
    { id: 'booking', label: 'Booking.com', url: bookingUrl(p) },
    { id: 'trivago', label: 'Trivago', url: siteSearch('trivago.pt', `hotéis ${p.destino}${quando(p)}`) },
    { id: 'google-hotels', label: 'Google Hotéis', url: googleHotelsUrl(p) },
    { id: 'tripadvisor', label: 'TripAdvisor', url: tripAdvisorUrl(`hotéis ${p.destino}${quando(p)}`) },
  ]
}

export function flightLinks(p: LinkParams): DeepLink[] {
  return [
    { id: 'skyscanner', label: 'Skyscanner', url: skyscannerUrl(p) },
    { id: 'google-flights', label: 'Google Flights', url: googleFlightsUrl(p) },
  ]
}

export function groundTransportLinks(p: LinkParams): DeepLink[] {
  const rota = `${p.origem ?? ''} ${p.destino}`.trim()
  return [
    { id: 'rome2rio', label: 'Rome2Rio', url: rome2rioUrl(p) },
    { id: 'trainline', label: 'Trainline', url: siteSearch('thetrainline.com', `comboio ${rota}${quando(p, false)}`) },
    { id: 'omio', label: 'Omio', url: siteSearch('omio.pt', `${rota}${quando(p, false)}`) },
    { id: 'flixbus', label: 'FlixBus', url: siteSearch('flixbus.pt', `${rota}${quando(p, false)}`) },
    { id: 'aluguer', label: 'Aluguer de carro', url: google(`aluguer de carro ${p.destino}${p.checkin ? ` levantar ${pt(p.checkin)}` : ''}${p.checkout ? ` devolver ${pt(p.checkout)}` : ''}`) },
  ]
}

export function activityLinks(query: string): DeepLink[] {
  return [
    { id: 'gyg', label: 'GetYourGuide', url: getYourGuideUrl(query) },
    { id: 'civitatis', label: 'Civitatis', url: civitatisUrl(query) },
    { id: 'viator', label: 'Viator', url: viatorUrl(query) },
  ]
}

export function restaurantLinks(query: string): DeepLink[] {
  return [
    { id: 'thefork', label: 'TheFork', url: theForkUrl(query) },
    { id: 'tripadvisor', label: 'TripAdvisor', url: tripAdvisorUrl(query) },
    { id: 'maps', label: 'Google Maps', url: mapsSearchUrl(query) },
  ]
}

/** Constrói os parâmetros dos links a partir de uma viagem (e dos IATA sugeridos pelo LLM). */
export function tripLinkParams(
  trip: { origem: string; destino: string; dataInicio?: string; dataFim?: string; perfil: { adultos: number; criancas: number } },
  iata: { iataOrigem?: string; iataDestino?: string } = {},
): LinkParams {
  return {
    destino: trip.destino, origem: trip.origem, checkin: trip.dataInicio, checkout: trip.dataFim,
    adultos: trip.perfil.adultos, criancas: trip.perfil.criancas, ...iata,
  }
}
