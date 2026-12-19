import type { ModuleDef } from './llm/runModule'
import { brainDef } from './modules/brain'
import { budgetDef } from './modules/budget'
import { conciergeDef } from './modules/concierge'
import { experiencesDef } from './modules/experiences'
import { hotelsDef } from './modules/hotels'
import { itineraryDef } from './modules/itinerary'
import { overviewDef } from './modules/overview'
import { transportDef } from './modules/transport'
import { hashInputs } from './llm/hash'
import type { ModuleKey, Trip } from './types'

export const PASSOS: { key: ModuleKey; label: string; def: ModuleDef<never, unknown> }[] = [
  { key: 'overview', label: 'Planeador', def: overviewDef as never },
  { key: 'hotels', label: 'Hotéis', def: hotelsDef as never },
  { key: 'transport', label: 'Transportes', def: transportDef as never },
  { key: 'experiences', label: 'Experiências', def: experiencesDef as never },
  { key: 'itinerary', label: 'Itinerário', def: itineraryDef as never },
  { key: 'budget', label: 'Orçamento', def: budgetDef as never },
  { key: 'concierge', label: 'Plano total', def: conciergeDef as never },
  { key: 'brain', label: 'Segundo cérebro', def: brainDef as never },
]

export type EstadoPasso = 'pendente' | 'a_correr' | 'feito' | 'ja_existia' | 'erro'
export interface ResultadoPasso { estado: EstadoPasso; erro?: string }
export type Progresso = Record<string, ResultadoPasso>

/** Erros que não vale a pena repetir nos passos seguintes (chave inválida, cancelado pelo utilizador). */
const FATAL = new Set(['auth', 'cancelled'])

export interface PlanDeps {
  /** Gera e guarda um módulo. */
  runStep: (key: ModuleKey, trip: Trip) => Promise<void>
  /** Lê a viagem atualizada da base de dados (cada passo usa o contexto dos anteriores). */
  reload: () => Promise<Trip>
  onProgress: (p: Progresso) => void
  pause?: (ms: number) => Promise<void>
  pauseMs?: number
  signal?: AbortSignal
}

/** Estado inicial: o que já existe e está atual fica «ja_existia». */
export function progressoInicial(trip: Trip): Progresso {
  const p: Progresso = {}
  for (const s of PASSOS) {
    const r = trip.modules[s.key]
    p[s.key] = { estado: r && r.inputsHash === hashInputs(trip) ? 'ja_existia' : 'pendente' }
  }
  return p
}

/**
 * Corre os passos por ordem, em série e com pausa entre pedidos (quota). Um passo que falha não
 * bloqueia os seguintes. `refazer` força tudo; sem ele só corre o que falta ou falhou.
 */
export async function planearTudo(trip: Trip, deps: PlanDeps, opts: { refazer?: boolean; anterior?: Progresso } = {}): Promise<Progresso> {
  const pause = deps.pause ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const prog: Progresso = { ...(opts.anterior ?? progressoInicial(trip)) }
  const emit = () => deps.onProgress({ ...prog })
  let atual = trip
  let correu = false
  emit()
  for (const passo of PASSOS) {
    if (deps.signal?.aborted) break
    if (!opts.refazer && (prog[passo.key]?.estado === 'ja_existia' || prog[passo.key]?.estado === 'feito')) continue
    if (correu) await pause(deps.pauseMs ?? 1500)
    prog[passo.key] = { estado: 'a_correr' }
    emit()
    try {
      await deps.runStep(passo.key, atual)
      atual = await deps.reload()
      prog[passo.key] = { estado: 'feito' }
      correu = true
    } catch (e) {
      const kind = (e as { kind?: string }).kind
      prog[passo.key] = { estado: 'erro', erro: (e as Error).message }
      emit()
      if (kind && FATAL.has(kind)) break
      correu = true
      continue
    }
    emit()
  }
  return prog
}
