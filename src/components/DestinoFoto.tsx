import { useEffect, useState, type ReactNode } from 'react'
import Paisagem from './Paisagem'
import { fotoDestino } from '@/lib/foto'
import { cn } from '@/lib/utils'

/**
 * Capa com a foto do destino (Wikipédia) e, enquanto carrega ou se não houver, uma paisagem ilustrada.
 * `imagem` (ex.: a capa criada com IA) substitui a foto da Wikipédia.
 * As fotos da Wikipédia recebem um tratamento de «hora dourada» (tons quentes do pôr do sol, céu rosado e vinheta),
 * para terem o mesmo ar das capas criadas com IA.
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
        style={{ ...(zoom && ok ? { animation: 'ken 22s ease-in-out infinite alternate' } : {}), ...(imagem ? {} : { filter: FILTRO_DOURADO }) }} />}
      {url && !imagem && ok && <HoraDourada />}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-slate-950/10" />
      <div className="relative h-full">{children}</div>
    </div>
  )
}

const FILTRO_DOURADO = 'sepia(.35) saturate(1.5) contrast(1.1) brightness(1.02) hue-rotate(-10deg)'

/** Camadas de cor por cima da foto: céu violeta/rosado, sol quente a baixar e vinheta, como numa foto ao pôr do sol. */
function HoraDourada() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* céu: tinge de laranja e rosa a parte de cima */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_134_84/.68)_0%,rgb(240_120_150/.45)_30%,transparent_62%)] mix-blend-color" />
      {/* luz dourada geral */}
      <div className="absolute inset-0 bg-[rgb(255_170_80/.4)] mix-blend-soft-light" />
      {/* sol baixo a brilhar */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_22%,rgb(255_200_130/.55),transparent_55%)] mix-blend-screen" />
      {/* vinheta */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(20_10_30/.5)_100%)]" />
    </div>
  )
}
