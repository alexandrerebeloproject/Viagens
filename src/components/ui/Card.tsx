import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
/** Painel de vidro: translúcido sobre o fundo, com rebordo fino e claro. */
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('vidro rounded-3xl p-4 sm:p-5', className)} {...p} />
}
