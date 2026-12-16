import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Card } from './ui/Card'
import { patchTrip } from '@/lib/db'
import { SUGESTOES, preferenciasDe, type PaginaPref } from '@/lib/preferencias'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Preferências que limitam a pesquisa (perto do centro, do aeroporto…). Aplicam-se na próxima geração. */
export default function PreferenciasBusca({ trip, pagina }: { trip: Trip; pagina: PaginaPref }) {
  const p = preferenciasDe(trip, pagina)
  const [nova, setNova] = useState('')
  /** Altera a lista a partir do valor guardado (não do da renderização), para cliques seguidos não se perderem. */
  const guardar = (fn: (atual: string[]) => string[]) =>
    patchTrip(trip.id, (t) => {
      const atual = preferenciasDe(t, pagina)
      return { preferenciasBusca: { ...t.preferenciasBusca, [pagina]: { ...atual, escolhas: fn(atual.escolhas) } } }
    })
  const alternar = (s: string) => void guardar((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]))
  const personalizadas = p.escolhas.filter((e) => !SUGESTOES[pagina].includes(e))
  const adicionar = () => { const v = nova.trim(); if (!v) return; setNova(''); void guardar((l) => (l.includes(v) ? l : [...l, v])) }

  return (
    <Card className="space-y-3 !p-0">
      <details open={p.escolhas.length > 0} className="group p-4">
      <summary className="flex list-none items-center justify-between gap-2">
        <span className="font-semibold">Preferências de pesquisa{p.escolhas.length > 0 && <span className="ml-2 rounded-full bg-sky-600 px-2 py-0.5 text-xs text-white">{p.escolhas.length}</span>}</span>
        <span className="text-xs text-slate-500 group-open:hidden">toca para escolher</span>
      </summary>
      <p className="mb-3 mt-2 text-sm text-slate-500">Limitam as respostas: a app só deve sugerir opções que as cumpram. Aplicam-se na próxima geração (Gerar/Regenerar).</p>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Preferências de pesquisa">
        {[...SUGESTOES[pagina], ...personalizadas].map((s) => {
          const on = p.escolhas.includes(s)
          return <button key={s} type="button" aria-pressed={on} onClick={() => alternar(s)}
            className={cn('rounded-full border px-3 py-1 text-sm', on ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 dark:border-slate-600')}>{s}</button>
        })}
      </div>
      <div className="flex gap-2">
        <input aria-label="Outra preferência" value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionar() } }} placeholder="Outra preferência (ex.: a menos de 10 min a pé da Sé)" />
        <button type="button" aria-label="Adicionar preferência" onClick={adicionar} className="rounded-full bg-sky-600 px-3 text-white transition active:scale-95"><Plus size={16} /></button>
      </div>
      </details>
    </Card>
  )
}
