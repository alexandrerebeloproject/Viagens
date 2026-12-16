import { useEffect, useState } from 'react'
import Paisagem from './Paisagem'
import { fotoCenario } from '@/lib/foto'

/** Fundo da app: paisagem fotográfica no topo que se dissolve no azul-noite (ou areia, no tema claro). */
export default function FundoApp() {
  const [url, setUrl] = useState<string>()
  const [ok, setOk] = useState(false)
  useEffect(() => { let v = true; fotoCenario().then((u) => v && setUrl(u)).catch(() => undefined); return () => { v = false } }, [])
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-slate-50 dark:bg-slate-950">
      <div className="absolute inset-x-0 top-0 h-[85vh] [mask-image:linear-gradient(to_bottom,black_25%,transparent)]">
        <Paisagem semente="fundo" noite className="opacity-90" />
        {url && <img src={url} alt="" onLoad={() => setOk(true)} onError={() => setUrl(undefined)} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${ok ? 'opacity-100' : 'opacity-0'}`} style={ok ? { animation: 'ken 40s ease-in-out infinite alternate' } : undefined} />}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-slate-50/80 via-slate-50/92 to-slate-50 dark:from-slate-950/55 dark:via-slate-950/80 dark:to-slate-950" />
    </div>
  )
}
