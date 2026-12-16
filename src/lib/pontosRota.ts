import type { Trip } from './types'

/** Nomes dos sítios por onde passa uma viagem: origem → destino (ou origem → cidades → origem, num roteiro). */
export function nomesDaRota(t: Pick<Trip, 'origem' | 'destino' | 'etapas' | 'regresso'>): string[] {
  const lugares = t.etapas?.length ? [t.origem, ...t.etapas.map((e) => e.cidade), ...(t.regresso ? [t.origem] : [])] : [t.origem, t.destino.split(',')[0]]
  return lugares.map((l) => l.trim()).filter(Boolean)
}
