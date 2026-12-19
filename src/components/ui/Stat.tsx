import type { ComponentType } from 'react'
import { cn } from '@/lib/utils'

const TONS = {
  // tons de uma cidade à noite: azul da hora azul, ouro das janelas, índigo, verde-água e cobre
  mar: 'from-[#6d8fd0] to-[#34528f]', sol: 'from-gold-soft to-gold-deep', uva: 'from-[#8f86d6] to-[#4b4596]', mato: 'from-[#5fb8a8] to-[#2b7468]', rosa: 'from-[#e09a7a] to-[#a5553a]',
} as const
export type Tom = keyof typeof TONS
const ROTA: Tom[] = ['mar', 'sol', 'uva', 'mato', 'rosa']

/** Número em destaque com ícone colorido. `indice` escolhe uma cor da paleta quando não se indica `tom`. */
export function Stat({ rotulo, valor, sub, alerta, icone: Icone, tom, indice = 0 }: { rotulo: string; valor: string; sub?: string; alerta?: boolean; icone?: ComponentType<{ size?: number }>; tom?: Tom; indice?: number }) {
  const t = TONS[tom ?? ROTA[indice % ROTA.length]]
  return (
    <div className="vidro flex flex-col items-start gap-2 rounded-2xl p-3.5 sm:flex-row sm:gap-3 sm:p-4 transition duration-200 hover:-translate-y-0.5 hover:border-gold/50">
      {Icone && <span className={cn('flex h-8 w-8 shrink-0 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-1 ring-white/25', t)}><Icone size={20} /></span>}
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{rotulo}</p>
        <p className={cn('break-words font-display text-base font-semibold leading-tight sm:text-xl', alerta && 'text-red-600')}>{valor}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  )
}
