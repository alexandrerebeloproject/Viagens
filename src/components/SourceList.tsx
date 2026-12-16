import { ExternalLink } from 'lucide-react'
import { dominio } from '@/lib/origens'
import type { Source } from '@/lib/types'

interface Props {
  sources: Source[]
  /** Serviços abertos (clima, mapas, câmbio…) usados além do modelo. */
  extra?: string[]
  /** Versão curta, para mensagens de chat. */
  compact?: boolean
}

/** Mostra de onde veio a informação: sites citados pelo modelo e serviços usados pela app. */
export default function SourceList({ sources, extra = [], compact = false }: Props) {
  const lista = sources.filter((s, i) => sources.findIndex((x) => x.url === s.url) === i)
  return (
    <section aria-label="Origem da informação" className={compact ? 'text-xs' : 'rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700'}>
      <h3 className={compact ? 'font-medium' : 'font-semibold'}>Onde obtive esta informação</h3>
      {lista.length > 0 ? (
        <ul className="mt-1 space-y-0.5">
          {lista.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-700 underline dark:text-sky-400">
                {s.title && s.title !== s.url ? s.title : dominio(s.url)}<ExternalLink size={12} aria-hidden="true" />
              </a>
              {s.site && s.site !== s.title && <span className="text-slate-500"> — {s.site}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-slate-500">Sem sites citados: a pesquisa na web estava desligada ou o modelo não indicou fontes. A informação vem do conhecimento do modelo, por isso confirma-a antes de decidir.</p>
      )}
      {extra.length > 0 && (
        <p className="mt-2 text-slate-500"><span className="font-medium">Também usado:</span> {extra.join(' · ')}.</p>
      )}
    </section>
  )
}
