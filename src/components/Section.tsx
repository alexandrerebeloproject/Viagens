import type { ReactNode } from 'react'
import { Card } from './ui/Card'

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="space-y-2 border-l-4 border-l-sky-400">
      <h3 className="font-semibold text-sky-800 dark:text-sky-200">{title}</h3>
      {children}
    </Card>
  )
}

export function Bullets({ items, empty = 'Não disponível nas fontes.' }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-slate-500">{empty}</p>
  return <ul className="list-disc space-y-1 pl-5 text-sm marker:text-sun">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
}
