import { ChevronDown, ExternalLink } from 'lucide-react'
import type { DeepLink } from '@/lib/deeplinks'

/** Um só botão «Reservar ▾» com os sites de reserva e consulta, em vez de uma fila de botões em cada cartão. */
export default function ReservarMenu({ links, rotulo = 'Reservar' }: { links: DeepLink[]; rotulo?: string }) {
  return (
    <details className="group relative">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800 [&::-webkit-details-marker]:hidden">
        {rotulo}<ChevronDown size={13} className="transition group-open:rotate-180" />
      </summary>
      <ul className="absolute left-0 z-20 mt-1 w-52 rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-900">
        {links.map((l) => (
          <li key={l.id}><a href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">{l.label}<ExternalLink size={12} /></a></li>
        ))}
      </ul>
    </details>
  )
}
