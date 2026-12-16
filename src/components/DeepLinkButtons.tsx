import { ExternalLink } from 'lucide-react'
import type { DeepLink } from '@/lib/deeplinks'

export default function DeepLinkButtons({ links }: { links: DeepLink[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800">
          {l.label}<ExternalLink size={12} />
        </a>
      ))}
    </div>
  )
}
