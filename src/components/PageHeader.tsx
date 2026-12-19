import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Cabeçalho de página no estilo «guia de cidade»: sobretítulo dourado, título grande em serifa e texto de apoio. */
export function PageHeader({ sobretitulo, titulo, children, acoes, className }: { sobretitulo: string; titulo: ReactNode; children?: ReactNode; acoes?: ReactNode; className?: string }) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-4 pb-1 pt-2', className)}>
      <div className="max-w-2xl space-y-2">
        <p className="sobretitulo">{sobretitulo}</p>
        <h1 className="text-4xl font-medium leading-[1.05] text-slate-900 sm:text-5xl dark:text-white dark:[text-shadow:0_2px_24px_rgb(0_0_0/.5)]">{titulo}</h1>
        {children && <div className="text-sm text-slate-600 sm:text-base dark:text-slate-300">{children}</div>}
      </div>
      {acoes}
    </header>
  )
}
