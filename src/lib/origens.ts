import type { ModuleKey } from './types'

export const OSM = 'OpenStreetMap / Nominatim (localização dos locais)'
export const OSRM = 'OSRM (tempos e distâncias de deslocação)'
export const METEO = 'Open-Meteo (clima histórico e previsão)'

/** Serviços abertos (não-IA) cujos dados a app junta ao resultado do modelo, por módulo. */
export const ORIGENS_POR_MODULO: Partial<Record<ModuleKey, string[]>> = {
  overview: [METEO, 'RestCountries (dados do país)', 'Frankfurter / BCE (taxas de câmbio)', OSM],
  hotels: [OSM, OSRM],
  experiences: [OSM],
  itinerary: [OSM, OSRM],
  budget: ['Frankfurter / BCE (conversão de moedas)'],
}

export function dominio(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}
