/** Links diretos pré-preenchidos para sites de reservas. Usam só parâmetros públicos de pesquisa;
 *  quando o formato exige identificadores internos, caem para uma pesquisa genérica no Google. */

export interface LinkParams {
  destino: string
  origem?: string
  checkin?: string // YYYY-MM-DD
  checkout?: string
  adultos?: number
  criancas?: number
  quartos?: number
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
  const q = new URLSearchParams({ ss: p.destino, group_adults: String(p.adultos ?? 2), group_children: String(p.criancas ?? 0), no_rooms: String(p.quartos ?? 1) })
  if (p.checkin) q.set('checkin', p.checkin)
  if (p.checkout) q.set('checkout', p.checkout)
  return `https://www.booking.com/searchresults.pt-pt.html?${q}`
}

/**
 * Página de um hotel concreto: pesquisa no Google Hotéis pelo nome exato, cidade e datas.
 * O Google reconhece o nome e abre a ficha desse hotel (preços de vários sites); se o hotel não existir, a pesquisa mostra-o logo.
 */
export function hotelPaginaUrl(nome: string, p: LinkParams): string {
  const datas = p.checkin && p.checkout ? ` ${p.checkin} a ${p.checkout}` : ''
  return `https://www.google.com/travel/search?q=${e(`${nome}, ${p.destino}${datas}`)}`
}

/** Pesquisa de um hotel concreto no Booking, com as datas e hóspedes da viagem. */
export function hotelUrl(nome: string, p: LinkParams): string {
  return bookingUrl({ ...p, destino: `${nome}, ${p.destino}` })
}

/** Trivago não tem parâmetros públicos estáveis: pesquisa no próprio site através do Google. */
/** Trivago não tem um link público estável com datas: pesquisa o hotel/destino com «trivago» no Google
 *  (sem datas, que fazem a pesquisa não encontrar nada); as datas escolhem-se depois no Trivago. */
export function trivagoUrl(p: LinkParams): string {
  return google(`${p.destino} trivago`)
}

export function expediaUrl(p: LinkParams): string {
  const q = new URLSearchParams({ destination: p.destino, adults: String(p.adultos ?? 2), rooms: String(p.quartos ?? 1) })
  if (p.checkin) q.set('startDate', p.checkin)
  if (p.checkout) q.set('endDate', p.checkout)
  return `https://www.expedia.com/Hotel-Search?${q}`
}

export function hotelsComUrl(p: LinkParams): string {
  const q = new URLSearchParams({ destination: p.destino, adults: String(p.adultos ?? 2), rooms: String(p.quartos ?? 1) })
  if (p.checkin) q.set('startDate', p.checkin)
  if (p.checkout) q.set('endDate', p.checkout)
  return `https://www.hotels.com/Hotel-Search?${q}`
}

export function googleHotelsUrl(p: LinkParams): string {
  const datas = p.checkin && p.checkout ? ` de ${p.checkin} a ${p.checkout}` : ''
  return `https://www.google.com/travel/search?q=${e(`hotéis em ${p.destino}${datas}`)}`
}

/** O site do próprio hotel (às vezes mais barato do que os intermediários). */
export const siteOficialUrl = (nome: string, destino: string) => google(`${nome} ${destino} site oficial`)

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

/** Abre o Google Maps com o caminho desde onde a pessoa está até ao destino. */
export const mapsIrUrl = (destino: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`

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

export function hotelLinks(p: LinkParams): DeepLink[] {
  return [
    { id: 'booking', label: 'Booking.com', url: bookingUrl(p) },
    { id: 'trivago', label: 'Trivago', url: trivagoUrl(p) },
    { id: 'google-hotels', label: 'Google Hotéis', url: googleHotelsUrl(p) },
    { id: 'tripadvisor', label: 'TripAdvisor', url: tripAdvisorUrl(`hotéis ${p.destino}`) },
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
    { id: 'trainline', label: 'Trainline', url: siteSearch('thetrainline.com', `comboio ${rota}`) },
    { id: 'omio', label: 'Omio', url: siteSearch('omio.pt', `${rota}`) },
    { id: 'flixbus', label: 'FlixBus', url: siteSearch('flixbus.pt', `${rota}`) },
    { id: 'aluguer', label: 'Aluguer de carro', url: google(`aluguer de carro ${p.destino}${p.checkin ? ` levantar ${pt(p.checkin)}` : ''}${p.checkout ? ` devolver ${pt(p.checkout)}` : ''}`) },
  ]
}

/** Links de reserva/consulta para um modo de transporte concreto. */
export function modeLinks(modo: string, ambito: 'chegada' | 'local', p: LinkParams): DeepLink[] {
  const rota = `${p.origem ?? ''} ${p.destino}`.trim()
  const chegada = ambito === 'chegada'
  const L = (id: string, label: string, url: string): DeepLink => ({ id, label, url })
  const transitMaps = L('maps', 'Google Maps (transportes)', mapsDirectionsUrl(chegada ? (p.origem ?? p.destino) : p.destino, p.destino, 'transit'))
  switch (modo) {
    case 'aviao': return flightLinks(p)
    case 'comboio': return chegada
      ? [L('trainline', 'Trainline', siteSearch('thetrainline.com', `comboio ${rota}`)), L('omio', 'Omio', siteSearch('omio.pt', `${rota}`)), L('rome2rio', 'Rome2Rio', rome2rioUrl(p))]
      : [transitMaps, L('trenitalia', 'Bilhetes de comboio', google(`bilhetes comboio regional ${p.destino}`))]
    case 'autocarro': return chegada
      ? [L('flixbus', 'FlixBus', siteSearch('flixbus.pt', `${rota}`)), L('omio', 'Omio', siteSearch('omio.pt', `autocarro ${rota}`)), L('rome2rio', 'Rome2Rio', rome2rioUrl(p))]
      : [transitMaps, L('bilhetes', 'Bilhetes de autocarro', google(`bilhetes autocarro transportes públicos ${p.destino}`))]
    case 'metro': return [transitMaps, L('bilhetes', 'Bilhetes e passes de metro', google(`bilhetes metro ${p.destino} preços`))]
    case 'taxi': return [L('taxi', 'Táxis oficiais', google(`táxi oficial ${p.destino} app reservar`)), L('freenow', 'FREE NOW', siteSearch('free-now.com', p.destino))]
    case 'uber': return [L('uber', 'Uber', 'https://m.uber.com/'), L('bolt', 'Bolt', siteSearch('bolt.eu', p.destino))]
    case 'aluguer_carro': return [
      L('rentalcars', 'Rentalcars', siteSearch('rentalcars.com', `aluguer de carro ${p.destino}`)),
      L('aluguer', 'Comparar preços', google(`aluguer de carro ${p.destino}${p.checkin ? ` levantar ${pt(p.checkin)}` : ''}${p.checkout ? ` devolver ${pt(p.checkout)}` : ''}`)),
    ]
    case 'caminhada': return [L('maps', 'Google Maps', mapsSearchUrl(`${p.destino} centro histórico`))]
    default: return []
  }
}

/** Aceita apenas URLs https válidos (o valor vem do LLM). */
export function safeHttpsUrl(u?: string): string | undefined {
  if (!u) return undefined
  try {
    const x = new URL(u.trim())
    return x.protocol === 'https:' && x.hostname.includes('.') ? x.toString() : undefined
  } catch { return undefined }
}

/** Página do monumento/atração: o site oficial (https) se existir; senão a 1.ª pesquisa Google «site oficial». */
export function monumentUrl(nome: string, destino: string, url?: string): string {
  return safeHttpsUrl(url) ?? google(`${nome} ${destino} site oficial`)
}

/** Links para comprar um bilhete/passe/transfer concreto (ex.: «MilanoCard», «Malpensa Express»). */
export function ticketLinks(nome: string, destino: string, siteOficial?: string): DeepLink[] {
  const q = `${nome} ${destino}`
  const oficial = safeHttpsUrl(siteOficial)
  return [
    ...(oficial ? [{ id: 'site-oficial', label: 'Site oficial (confirmar)', url: oficial }] : []),
    { id: 'oficial', label: 'Comprar (site oficial)', url: google(`${q} comprar bilhete site oficial`) },
    { id: 'gyg', label: 'GetYourGuide', url: getYourGuideUrl(q) },
    { id: 'viator', label: 'Viator', url: viatorUrl(q) },
    { id: 'maps', label: 'Google Maps', url: mapsSearchUrl(q) },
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
    adultos: trip.perfil.adultos, criancas: trip.perfil.criancas, quartos: Math.max(1, Math.ceil(trip.perfil.adultos / 2)), ...iata,
  }
}
