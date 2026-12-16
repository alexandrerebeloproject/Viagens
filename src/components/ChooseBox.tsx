import { patchTrip } from '@/lib/db'
import { alternarEscolha, procurarEscolha, type Candidato } from '@/lib/escolhas'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Caixa «Escolher»: marca esta opção sugerida como parte do TEU plano (entra em «Minhas escolhas» e no orçamento realista). */
export default function ChooseBox({ trip, c, className }: { trip: Trip; c: Candidato; className?: string }) {
  const escolha = procurarEscolha(trip, c.nome)
  const marcada = !!escolha
  return (
    <label className={cn('inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
      marcada ? 'border-green-600 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100' : 'border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200', className)}>
      <input type="checkbox" aria-label={`Escolher ${c.nome}`} checked={marcada}
        onChange={() => void patchTrip(trip.id, (t) => ({ escolhas: alternarEscolha(t, c) }))} />
      {marcada ? (escolha.reservado ? 'Escolhido · reservado' : 'Escolhido') : 'Escolher'}
    </label>
  )
}
