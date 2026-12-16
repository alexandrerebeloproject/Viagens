import { ExternalLink } from 'lucide-react'
import type { Source } from '@/lib/types'

export default function SourceList({ sources }: { sources: Source[] }) {
  if (!sources.length) return <p className="text-xs text-slate-500">Sem fontes indicadas.</p>
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium">Fontes ({sources.length})</summary>
      <ul className="mt-2 space-y-1">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 underline">
              {s.title}<ExternalLink size={12} />
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}
