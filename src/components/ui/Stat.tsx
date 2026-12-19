import type { ComponentType } from 'react'
import { cn } from '@/lib/utils'

const TONS = {
  mar: 'from-sky-400 to-sky-600', sol: 'from-sun-soft to-sun', uva: 'from-violet-400 to-violet-600', mato: 'from-emerald-400 to-emerald-600', rosa: 'from-rose-400 to-rose-600',
} as const
export type Tom = keyof typeof TONS
const ROTA: Tom[] = ['mar', 'sol', 'uva', 'mato', 'rosa']

/** Número em destaque com ícone colorido. `indice` escolhe uma cor da paleta quando não se indica `tom`. */
export function Stat({ rotulo, valor, sub, alerta, icone: Icone, tom, indice = 0 }: { rotulo: string; valor: string; sub?: string; alerta?: boolean; icone?: ComponentType<{ size?: number }>; tom?: Tom; indice?: number }) {
  const t = TONS[tom ?? ROTA[indice % ROTA.length]]
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-[0_10px_30px_-18px_rgba(14,21,38,.35)] backdrop-blur-sm transition duration-200 hover:-translate-y-0.5 dark:border-slate-700/70 dark:bg-slate-800/80">
      {Icone && <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md', t)}><Icone size={20} /></span>}
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{rotulo}</p>
        <p className={cn('break-words text-lg font-semibold leading-tight sm:text-xl', alerta && 'text-red-600')}>{valor}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  )
}
