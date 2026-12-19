import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const styles: Record<Variant, string> = {
  primary: 'btn-ouro',
  secondary: 'border border-slate-300/80 bg-white/60 text-slate-800 backdrop-blur-xl hover:border-gold hover:bg-white/80 dark:border-white/20 dark:bg-white/[.07] dark:text-slate-100 dark:hover:border-gold/60 dark:hover:bg-white/[.12]',
  danger: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md shadow-red-600/25 hover:brightness-110',
  ghost: 'hover:bg-slate-200/70 dark:hover:bg-white/10',
}
export function Button({ variant = 'primary', className, ref, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      className={cn('inline-flex select-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-50', styles[variant], className)}
      {...p}
    />
  )
}
