import { ArrowRight, Bell, Lightbulb, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { patchTrip } from '@/lib/db'
import { caminhoDeResolucao, eConflito, todosInsights, type Insight } from '@/lib/insights'
import type { Pagina } from '@/lib/schemas/brain'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const COR = { alta: 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40', media: 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40', info: 'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40' }
const ROTULO: Record<Insight['tipo'], string> = { poupanca: 'poupança', armadilha: 'armadilha', alternativa: 'alternativa', local_escondido: 'local escondido', conflito: 'conflito', decisao: 'decisão' }

export function InsightCard({ trip, i }: { trip: Trip; i: Insight }) {
  return (
    <li className={cn('rounded-lg border p-3 text-sm', COR[i.severidade])}>
      <div className="flex items-start justify-between gap-2">
        <p><span className="mr-2 rounded bg-white/70 px-1.5 text-xs dark:bg-black/30">{ROTULO[i.tipo]}</span><strong><Link className="hover:underline" to={`/viagem/${trip.id}/${caminhoDeResolucao(i)}`}>{i.titulo}</Link></strong></p>
        <button aria-label={`Ignorar «${i.titulo}»`} title="Ignorar" className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
          onClick={() => void patchTrip(trip.id, (t) => ({ insightsDispensados: [...(t.insightsDispensados ?? []), i.id] }))}><X size={14} /></button>
      </div>
      <p>{i.texto}</p>
      <p className="text-xs text-slate-500">Origem: {i.origem === 'regra' ? 'regra da app, calculada com os teus dados (sem IA)' : <>análise do assistente, com base nas fontes do <Link className="underline" to={`/viagem/${trip.id}/cerebro`}>Segundo cérebro</Link></>}</p>
      {i.acaoSugerida && <p className="text-slate-600 dark:text-slate-300">→ {i.acaoSugerida}</p>}
      <Link className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sky-700 underline dark:text-sky-400" to={`/viagem/${trip.id}/${caminhoDeResolucao(i)}`}>
        {i.tipo === 'conflito' ? 'Resolver' : 'Ver'} <ArrowRight size={12} />
      </Link>
    </li>
  )
}

/** Insights relevantes para a página atual (regras em código + LLM). Aparece recolhido para não distrair. */
export default function InsightsPanel({ trip, pagina, max = 4 }: { trip: Trip; pagina: Pagina; max?: number }) {
  const lista = todosInsights(trip, { pagina }).filter((i) => !eConflito(i))
  if (!lista.length) return null
  return (
    <details className="rounded-2xl border border-slate-200 bg-white/70 p-3 backdrop-blur dark:border-slate-700 dark:bg-slate-800/60">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium"><Lightbulb size={16} className="text-amber-500" />Insights desta página ({lista.length})</summary>
      <ul className="mt-2 space-y-2">{lista.slice(0, max).map((i) => <InsightCard key={i.id} trip={trip} i={i} />)}</ul>
      {lista.length > max && <p className="mt-2 text-xs"><Link className="text-sky-700 dark:text-sky-400 underline" to="../cerebro">Ver todos no Segundo cérebro</Link></p>}
    </details>
  )
}

/** Sino com o nº de conflitos; os conflitos ficam escondidos até o abrires. */
export function ConflictBell({ trip }: { trip: Trip }) {
  const [pos, setPos] = useState<{ top: number; right: number }>()
  const aberto = !!pos
  const btn = useRef<HTMLButtonElement>(null)
  const setAberto = (v: boolean | ((a: boolean) => boolean)) => {
    const abrir = typeof v === 'function' ? v(aberto) : v
    const r = btn.current?.getBoundingClientRect()
    setPos(abrir ? { top: (r?.bottom ?? 0) + 8, right: window.innerWidth - (r?.right ?? window.innerWidth) } : undefined)
  }
  useEffect(() => {
    if (!aberto) return
    const fechar = () => setPos(undefined)
    window.addEventListener('scroll', fechar); window.addEventListener('resize', fechar)
    return () => { window.removeEventListener('scroll', fechar); window.removeEventListener('resize', fechar) }
  }, [aberto])
  const conflitos = todosInsights(trip).filter(eConflito)
  return (
    <div className="relative">
      <button ref={btn} type="button" aria-expanded={aberto} aria-controls="painel-conflitos"
        aria-label={conflitos.length ? `Conflitos: ${conflitos.length}` : 'Conflitos: nenhum'}
        onClick={() => setAberto((a) => !a)}
        className="relative inline-flex items-center rounded-full border border-white/40 bg-white/85 p-2.5 text-slate-800 shadow backdrop-blur transition hover:bg-white active:scale-95 dark:bg-slate-800/85 dark:text-slate-100">
        <Bell size={18} />
        {conflitos.length > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-semibold text-white">{conflitos.length}</span>}
      </button>
      {pos && createPortal(
        <section id="painel-conflitos" aria-label="Conflitos" style={{ top: pos.top, right: Math.max(8, pos.right) }} className="anim-pop fixed z-50 w-[min(92vw,28rem)] space-y-2 rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Conflitos ({conflitos.length})</h2>
            <button type="button" aria-label="Fechar conflitos" onClick={() => setAberto(false)}><X size={16} /></button>
          </div>
          {conflitos.length
            ? <ul className="max-h-[60vh] space-y-2 overflow-y-auto" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setAberto(false) }}>{conflitos.map((i) => <InsightCard key={i.id} trip={trip} i={i} />)}</ul>
            : <p className="text-sm text-slate-500">Sem conflitos. Tudo certo por agora.</p>}
        </section>, document.body,
      )}
    </div>
  )
}
