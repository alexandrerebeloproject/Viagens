import { useEffect, useState, type ReactNode } from 'react'
import Paisagem from './Paisagem'
import { fotoDestino } from '@/lib/foto'
import { cn } from '@/lib/utils'

/**
 * Capa com a foto do destino (Wikipédia) e, enquanto carrega ou se não houver, uma paisagem ilustrada.
 * `imagem` (ex.: a capa criada com IA) substitui a foto da Wikipédia.
 */
export default function DestinoFoto({ destino, imagem, className, children, zoom = true }: { destino: string; imagem?: string; className?: string; children?: ReactNode; zoom?: boolean }) {
  const [res, setRes] = useState<{ destino: string; url?: string }>()
  const [carregada, setCarregada] = useState<string>()
  useEffect(() => {
    if (imagem) return
    let vivo = true
    fotoDestino(destino).then((u) => vivo && setRes({ destino, url: u })).catch(() => undefined)
    return () => { vivo = false }
  }, [destino, imagem])
  const url = imagem ?? (res?.destino === destino ? res.url : undefined)
  const ok = !!url && carregada === url
  return (
    <div className={cn('relative isolate overflow-hidden bg-slate-300', className)}>
      <Paisagem semente={destino} />
      {url && <img key={url} src={url} alt="" loading="lazy" onLoad={() => setCarregada(url)} onError={() => { if (!imagem) setRes({ destino }) }}
        className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', ok ? 'opacity-100' : 'opacity-0')}
        style={zoom && ok ? { animation: 'ken 22s ease-in-out infinite alternate' } : undefined} />}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-slate-950/10" />
      <div className="relative h-full">{children}</div>
    </div>
  )
}
