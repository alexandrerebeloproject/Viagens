import { create } from 'zustand'
import { db, saveModule } from '@/lib/db'
import { createProvider } from '@/lib/llm'
import { LLMError } from '@/lib/llm/errors'
import { runModule, type ModuleDef } from '@/lib/llm/runModule'
import { comReutilizacao } from '@/lib/llm/reutilizar'
import { connectionsDef } from '@/lib/modules/connections'
import { PASSOS, planearTudo, type Progresso } from '@/lib/orchestrator'
import type { ModuleKey, Trip } from '@/lib/types'
import { useSettings } from './settingsStore'

export interface TarefaModulo { running: boolean; progress: string; error: Error | null }
export interface TarefaRoteiro { running: boolean; msg: string; erro: string; cidade?: string }
export interface TarefaPlano { running: boolean; prog: Progresso | null; msg: string; erro: string }

interface GenState {
  /** Gerações individuais, por `${tripId}:${módulo}`. Vivem fora dos componentes: sobrevivem à troca de aba. */
  modulos: Record<string, TarefaModulo>
  /** «Gerar tudo» por viagem. */
  planos: Record<string, TarefaPlano>
  /** «Gerar roteiro»: todas as cidades e as ligações entre elas. */
  roteiros: Record<string, TarefaRoteiro>
  gerarRoteiro: (pai: Trip, opts?: { pauseMs?: number }) => Promise<void>
  cancelarRoteiro: (paiId: string) => void
  gerarModulo: <T, U>(trip: Trip, def: ModuleDef<T, U>) => Promise<void>
  cancelarModulo: (tripId: string, key: ModuleKey) => void
  gerarTudo: (trip: Trip, opts?: { refazer?: boolean; pauseMs?: number }) => Promise<void>
  cancelarPlano: (tripId: string) => void
}

export const chaveTarefa = (tripId: string, key: string) => `${tripId}:${key}`
const aborts = new Map<string, AbortController>()
const vazio: TarefaModulo = { running: false, progress: '', error: null }
const planoVazio: TarefaPlano = { running: false, prog: null, msg: '', erro: '' }

/** Corre um módulo reaproveitando pesquisas iguais (exceto ao regenerar). Se a resposta não prestar, esquece a pesquisa. */
async function correr<T, U>(def: ModuleDef<T, U>, trip: Trip, o: { fresco: boolean; signal: AbortSignal; onProgress: (m: string) => void; provider?: ReturnType<typeof createProvider> }) {
  const { settings } = useSettings.getState()
  const r = comReutilizacao(o.provider ?? createProvider(settings), { model: `${settings.provider}:${settings.model}`, pesquisaWeb: settings.pesquisaWeb !== false, fresco: o.fresco })
  try {
    return await runModule(def, trip, r.provider, { model: settings.model, signal: o.signal, onProgress: o.onProgress })
  } catch (e) {
    if (e instanceof LLMError && e.kind === 'invalid') await r.esquecer()
    throw e
  }
}

export const useGeneration = create<GenState>()((set, get) => {
  const setModulo = (k: string, p: Partial<TarefaModulo>) =>
    set((s) => ({ modulos: { ...s.modulos, [k]: { ...(s.modulos[k] ?? vazio), ...p } } }))
  const setPlano = (id: string, p: Partial<TarefaPlano>) =>
    set((s) => ({ planos: { ...s.planos, [id]: { ...(s.planos[id] ?? planoVazio), ...p } } }))

  return {
    modulos: {}, planos: {}, roteiros: {},

    async gerarRoteiro(pai, opts = {}) {
      const id = pai.id
      if (get().roteiros[id]?.running) return
      const setR = (p: Partial<TarefaRoteiro>) => set((s) => ({ roteiros: { ...s.roteiros, [id]: { ...(s.roteiros[id] ?? { running: false, msg: '', erro: '' }), ...p } } }))
      const stop = { v: false }
      aborts.set(`roteiro:${id}`, { abort: () => { stop.v = true; for (const e of pai.etapas ?? []) get().cancelarPlano(e.tripId); get().cancelarModulo(id, 'connections') } } as AbortController)
      setR({ running: true, msg: '', erro: '' })
      try {
        const etapas = pai.etapas ?? []
        for (const [i, e] of etapas.entries()) {
          if (stop.v) break
          setR({ msg: `${e.cidade} (${i + 1}/${etapas.length})`, cidade: e.cidade })
          const filha = await db.trips.get(e.tripId)
          if (filha) await get().gerarTudo(filha, { pauseMs: opts.pauseMs })
          if (!stop.v && i < etapas.length - 1) await new Promise((r) => setTimeout(r, opts.pauseMs ?? 1500))
        }
        if (!stop.v) {
          setR({ msg: 'Ligações entre cidades (avião vs comboio)', cidade: undefined })
          const atual = (await db.trips.get(id)) ?? pai
          await get().gerarModulo(atual, connectionsDef)
        }
      } catch (e) {
        setR({ erro: (e as Error).message })
      } finally {
        aborts.delete(`roteiro:${id}`)
        setR({ running: false, msg: '' })
      }
    },
    cancelarRoteiro: (paiId) => aborts.get(`roteiro:${paiId}`)?.abort(),

    async gerarModulo(trip, def) {
      const k = chaveTarefa(trip.id, def.key)
      if (get().modulos[k]?.running || get().planos[trip.id]?.running) return
      const ctrl = new AbortController()
      aborts.set(k, ctrl)
      setModulo(k, { running: true, progress: '', error: null })
      try {
        const r = await correr(def, trip, { fresco: !!trip.modules[def.key], signal: ctrl.signal, onProgress: (m) => setModulo(k, { progress: m }) })
        await saveModule(trip.id, def.key, r)
      } catch (e) {
        if (!(e instanceof LLMError && e.kind === 'cancelled')) setModulo(k, { error: e as Error })
      } finally {
        aborts.delete(k)
        setModulo(k, { running: false, progress: '' })
      }
    },

    cancelarModulo: (tripId, key) => aborts.get(chaveTarefa(tripId, key))?.abort(),

    async gerarTudo(trip, opts = {}) {
      const id = trip.id
      if (get().planos[id]?.running) return
      const ativos = Object.entries(get().modulos).some(([k, v]) => k.startsWith(`${id}:`) && v.running)
      if (ativos) return
      const ctrl = new AbortController()
      aborts.set(`plano:${id}`, ctrl)
      const anterior = get().planos[id]?.prog
      const pend = { estado: 'pendente' as const }
      setPlano(id, { running: true, msg: '', erro: '' })
      try {
        const { settings } = useSettings.getState()
        const provider = createProvider(settings)
        const res = await planearTudo(trip, {
          signal: ctrl.signal,
          pauseMs: opts.pauseMs ?? 1500,
          onProgress: (p) => setPlano(id, { prog: p }),
          reload: async () => (await db.trips.get(id))!,
          runStep: async (key, t) => {
            const passo = PASSOS.find((p) => p.key === key)!
            setPlano(id, { msg: `${passo.label}: a pesquisar e organizar…` })
            const r = await correr(passo.def, t, { provider, fresco: !!opts.refazer || !!t.modules[key], signal: ctrl.signal, onProgress: (m) => setPlano(id, { msg: `${passo.label}: ${m}` }) })
            await saveModule(id, key, r)
          },
        }, {
          refazer: opts.refazer,
          anterior: opts.refazer ? Object.fromEntries(PASSOS.map((p) => [p.key, pend]))
            : anterior ? Object.fromEntries(Object.entries(anterior).map(([k, v]) => [k, v.estado === 'erro' || v.estado === 'a_correr' ? pend : v])) : undefined,
        })
        setPlano(id, { prog: res })
      } catch (e) {
        setPlano(id, { erro: (e as Error).message })
      } finally {
        aborts.delete(`plano:${id}`)
        setPlano(id, { running: false, msg: '' })
      }
    },

    cancelarPlano: (tripId) => aborts.get(`plano:${tripId}`)?.abort(),
  }
})

/** Estado de geração de um módulo: individual, ou como passo do «Gerar tudo». */
export function useEstadoModulo(tripId: string, key: ModuleKey): TarefaModulo {
  const m = useGeneration((s) => s.modulos[chaveTarefa(tripId, key)])
  const p = useGeneration((s) => s.planos[tripId])
  if (p?.running && p.prog?.[key]?.estado === 'a_correr') return { running: true, progress: p.msg, error: null }
  return m ?? vazio
}

/** Módulos a gerar neste momento (individuais ou passo do «Gerar tudo»). */
export function useAGerar(tripId: string): ModuleKey[] {
  const modulos = useGeneration((s) => s.modulos)
  const p = useGeneration((s) => s.planos[tripId])
  const ks = Object.entries(modulos).filter(([k, v]) => v.running && k.startsWith(`${tripId}:`)).map(([k]) => k.slice(tripId.length + 1) as ModuleKey)
  if (p?.running) for (const [k, v] of Object.entries(p.prog ?? {})) if (v.estado === 'a_correr') ks.push(k as ModuleKey)
  return ks
}

export { planoVazio }
