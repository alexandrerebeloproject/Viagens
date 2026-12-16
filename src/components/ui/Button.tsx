import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
const styles: Record<Variant, string> = {
  primary: 'bg-gradient-to-br from-sky-500 to-sky-700 text-white shadow-md shadow-sky-700/25 hover:shadow-lg hover:shadow-sky-700/30 hover:brightness-110',
  secondary: 'border border-slate-300 bg-white/70 text-slate-800 backdrop-blur hover:border-sky-400 hover:bg-white dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800',
  danger: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md shadow-red-600/25 hover:brightness-110',
  ghost: 'hover:bg-slate-200/70 dark:hover:bg-slate-800',
}
export function Button({ variant = 'primary', className, ref, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      className={cn('inline-flex select-none items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-50', styles[variant], className)}
      {...p}
    />
  )
}
