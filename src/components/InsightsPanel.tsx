import { Lightbulb, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { patchTrip } from '@/lib/db'
import { todosInsights, type Insight } from '@/lib/insights'
import type { Pagina } from '@/lib/schemas/brain'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const COR = { alta: 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40', media: 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40', info: 'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40' }
const ROTULO: Record<Insight['tipo'], string> = { poupanca: 'poupança', armadilha: 'armadilha', alternativa: 'alternativa', local_escondido: 'local escondido', conflito: 'conflito', decisao: 'decisão' }

export function InsightCard({ trip, i }: { trip: Trip; i: Insight }) {
  return (
    <li className={cn('rounded-lg border p-3 text-sm', COR[i.severidade])}>
      <div className="flex items-start justify-between gap-2">
        <p><span className="mr-2 rounded bg-white/70 px-1.5 text-xs dark:bg-black/30">{ROTULO[i.tipo]}</span><strong>{i.titulo}</strong></p>
        <button aria-label={`Ignorar «${i.titulo}»`} title="Ignorar" className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
          onClick={() => void patchTrip(trip.id, (t) => ({ insightsDispensados: [...(t.insightsDispensados ?? []), i.id] }))}><X size={14} /></button>
      </div>
      <p>{i.texto}</p>
      {i.acaoSugerida && <p className="text-slate-600 dark:text-slate-300">→ {i.acaoSugerida}</p>}
    </li>
  )
}

/** Insights relevantes para a página atual (regras em código + LLM). Aparece recolhido para não distrair. */
export default function InsightsPanel({ trip, pagina, max = 4 }: { trip: Trip; pagina: Pagina; max?: number }) {
  const lista = todosInsights(trip, { pagina })
  if (!lista.length) return null
  return (
    <details open={lista.some((i) => i.severidade === 'alta')} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium"><Lightbulb size={16} className="text-amber-500" />Insights desta página ({lista.length})</summary>
      <ul className="mt-2 space-y-2">{lista.slice(0, max).map((i) => <InsightCard key={i.id} trip={trip} i={i} />)}</ul>
      {lista.length > max && <p className="mt-2 text-xs"><Link className="text-sky-700 dark:text-sky-400 underline" to="../cerebro">Ver todos no Segundo cérebro</Link></p>}
    </details>
  )
}
