export interface LatLon { lat: number; lon: number }

export function haversineKm(a: LatLon, b: LatLon): number {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Estimativa a pé (5 km/h, com fator 1.25 para trajetos reais) quando não há rota. */
export function estimateWalkMinutes(km: number): number {
  return Math.round((km * 1.25 * 60) / 5)
}

/** Transportes públicos: espera média de 8 min + trajeto (x1.3) a 18 km/h. */
export function estimateTransitMinutes(km: number): number {
  return Math.round(8 + ((km * 1.3) / 18) * 60)
}
