import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-[0_10px_30px_-18px_rgba(14,21,38,.35)] backdrop-blur-sm dark:border-slate-700/70 dark:bg-slate-800/80', className)} {...p} />
}
