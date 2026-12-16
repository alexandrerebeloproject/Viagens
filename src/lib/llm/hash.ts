import type { Trip } from '../types'

/** Hash estável (FNV-1a) dos dados da viagem que influenciam os resultados. */
export function hashInputs(trip: Trip): string {
  const relevant = [
    trip.origem, trip.destino, trip.destinosExtra ?? [], trip.dataInicio ?? '', trip.dataFim ?? '',
    trip.flexivel, trip.orcamentoTotal ?? null, trip.moeda, trip.perfil,
    ...(trip.etapas ? [trip.etapas.map((e) => [e.cidade, e.diaInicio, e.diaFim]), !!trip.regresso] : []),
    ...(trip.preferenciasBusca ? [trip.preferenciasBusca] : []),
  ]
  const s = JSON.stringify(relevant)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}
