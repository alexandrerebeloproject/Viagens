import type { ReactNode } from 'react'
import { Card } from './ui/Card'

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="space-y-3">
      <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold text-slate-900 dark:text-white"><span aria-hidden="true" className="h-4 w-1 rounded-full bg-gradient-to-b from-gold-soft to-gold-deep" />{title}</h3>
      {children}
    </Card>
  )
}

export function Bullets({ items, empty = 'Não disponível nas fontes.' }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-slate-500">{empty}</p>
  return <ul className="list-disc space-y-1 pl-5 text-sm marker:text-sun">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
}
