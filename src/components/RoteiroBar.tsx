import { Link, NavLink } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Barra do roteiro (cidades): aparece no roteiro e em cada cidade, para saltar entre elas. */
export default function RoteiroBar({ trip }: { trip: Trip }) {
  const paiId = trip.filhaDe ?? (trip.etapas ? trip.id : undefined)
  const pai = useLiveQuery(() => (paiId ? db.trips.get(paiId) : undefined), [paiId])
  if (!pai?.etapas) return null
  const cls = (a: boolean) => cn('whitespace-nowrap rounded-lg px-3 py-1 text-sm', a ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100')
  return (
    <nav aria-label="Cidades do roteiro" className="-mx-4 flex items-center gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
      <span className="text-xs font-semibold text-slate-500">Roteiro:</span>
      <NavLink end to={`/viagem/${pai.id}`} className={({ isActive }) => cls(isActive)}>Visão geral</NavLink>
      <NavLink to={`/viagem/${pai.id}/ligacoes`} className={({ isActive }) => cls(isActive)}>Avião vs comboio</NavLink>
      {pai.etapas.map((e) => <Link key={e.id} to={`/viagem/${e.tripId}`} className={cls(trip.id === e.tripId)}>{e.cidade}</Link>)}
    </nav>
  )
}
