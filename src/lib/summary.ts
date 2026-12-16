import { hashInputs } from './llm/hash'
import { PASSOS } from './orchestrator'
import type { ModuleKey, Trip } from './types'

/** Rota (aba) de cada módulo gerável. */
export const ROTA_MODULO: Record<string, string> = {
  overview: 'planeador', hotels: 'hoteis', transport: 'transportes', experiences: 'experiencias',
  itinerary: 'itinerario', budget: 'orcamento', concierge: 'concierge', brain: 'cerebro',
}

export type EstadoModulo = 'gerado' | 'desatualizado' | 'por_gerar'
export interface LinhaModulo { key: ModuleKey; label: string; rota: string; estado: EstadoModulo; geradoEm?: string }

export function estadoDosModulos(trip: Trip): LinhaModulo[] {
  const h = hashInputs(trip)
  return PASSOS.map((p) => {
    const r = trip.modules[p.key]
    return { key: p.key, label: p.label, rota: ROTA_MODULO[p.key], estado: !r ? 'por_gerar' : r.inputsHash === h ? 'gerado' : 'desatualizado', geradoEm: r?.generatedAt }
  })
}

export const emFaltaOuAntigos = (trip: Trip): number => estadoDosModulos(trip).filter((l) => l.estado !== 'gerado').length
