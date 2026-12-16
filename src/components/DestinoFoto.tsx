import { useEffect, useState, type ReactNode } from 'react'
import Paisagem from './Paisagem'
import { fotoDestino } from '@/lib/foto'
import { cn } from '@/lib/utils'

/** Capa com a foto do destino (Wikipédia) e, enquanto carrega ou se não houver, uma paisagem ilustrada. */
export default function DestinoFoto({ destino, className, children, zoom = true }: { destino: string; className?: string; children?: ReactNode; zoom?: boolean }) {
  const [res, setRes] = useState<{ destino: string; url?: string; ok?: boolean }>()
  useEffect(() => {
    let vivo = true
    fotoDestino(destino).then((u) => vivo && setRes({ destino, url: u })).catch(() => undefined)
    return () => { vivo = false }
  }, [destino])
  const url = res?.destino === destino ? res.url : undefined
  const ok = res?.destino === destino && !!res.ok
  return (
    <div className={cn('relative isolate overflow-hidden bg-slate-300', className)}>
      <Paisagem semente={destino} />
      {url && <img src={url} alt="" loading="lazy" onLoad={() => setRes((r) => (r ? { ...r, ok: true } : r))} onError={() => setRes({ destino })}
        className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', ok ? 'opacity-100' : 'opacity-0')}
        style={zoom && ok ? { animation: 'ken 22s ease-in-out infinite alternate' } : undefined} />}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-slate-950/10" />
      <div className="relative h-full">{children}</div>
    </div>
  )
}
