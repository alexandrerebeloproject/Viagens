import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Compass, Download, Plus, Upload } from 'lucide-react'
import DestinoFoto from '@/components/DestinoFoto'
import Paisagem from '@/components/Paisagem'
import { db, exportTrips, importTrips } from '@/lib/db'
import { daysBetween, daysUntil, formatDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { downloadText } from '@/lib/download'

export default function Home() {
  const trips = useLiveQuery(() => db.trips.orderBy('updatedAt').reverse().toArray(), [])
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  const onImport = async (file?: File) => {
    if (!file) return
    try {
      const n = await importTrips(await file.text())
      setMsg(`${n} viagem(ns) importada(s).`)
    } catch (e) {
      setMsg((e as Error).message)
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const visiveis = trips?.filter((t) => !t.filhaDe) ?? []
  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[2rem] text-white shadow-xl shadow-sky-900/20">
        <Paisagem semente="viagens-hero" />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/70 via-slate-950/25 to-transparent" />
        <div className="relative max-w-xl space-y-4 p-7 sm:p-10">
          <p className="anim-up text-sm font-semibold uppercase tracking-[0.2em] text-sun-soft">O teu consultor de viagens</p>
          <h1 className="anim-up text-4xl leading-tight sm:text-6xl" style={{ '--d': '.08s' } as React.CSSProperties}>As minhas viagens</h1>
          <p className="anim-up text-base text-white/85" style={{ '--d': '.16s' } as React.CSSProperties}>Planeia, compara e leva tudo contigo.</p>
          <div className="anim-up flex flex-wrap gap-2" style={{ '--d': '.24s' } as React.CSSProperties}>
            <Link to="/nova"><Button className="!from-sun-soft !to-sun !shadow-orange-600/30"><Plus size={16} />Nova viagem</Button></Link>
            <Button variant="secondary" className="!border-white/40 !bg-white/15 !text-white" onClick={() => fileRef.current?.click()}><Upload size={16} />Importar</Button>
            <Button variant="secondary" className="!border-white/40 !bg-white/15 !text-white" disabled={!trips?.length} onClick={() => downloadText(exportTrips(trips ?? []), 'viagens-backup.json', 'application/json')}><Download size={16} />Exportar</Button>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Importar ficheiro" onChange={(e) => void onImport(e.target.files?.[0])} />
      </section>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {trips && trips.length === 0 && (
        <Card className="space-y-3 py-10 text-center"><Compass size={40} className="mx-auto text-sky-500" style={{ animation: 'float 4s ease-in-out infinite' }} /><p>Ainda não tens viagens.</p><Link to="/nova"><Button>Planear a primeira viagem</Button></Link></Card>
      )}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((t, i) => {
          const until = daysUntil(t.dataInicio)
          const dias = daysBetween(t.dataInicio, t.dataFim)
          return (
            <Link key={t.id} to={`/viagem/${t.id}`} className="anim-up group" style={{ '--d': `${Math.min(i, 8) * 0.06}s` } as React.CSSProperties}>
              <DestinoFoto destino={t.etapas?.[0]?.cidade ?? t.destino} className="h-64 rounded-3xl shadow-lg shadow-slate-900/15 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-2xl">
                <div className="flex h-full flex-col justify-between p-5 text-white">
                  <div className="flex flex-wrap gap-2 text-xs font-semibold">
                    {t.etapas?.length ? <span className="rounded-full bg-violet-500/90 px-3 py-1">Roteiro · {t.etapas.length} cidades</span> : null}
                    {until !== undefined && until >= 0 && <span className="rounded-full bg-sun/90 px-3 py-1">Faltam {until} dia(s)</span>}
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold leading-tight drop-shadow">{t.titulo}</h2>
                    <p className="text-sm text-white/85">{t.origem} → {t.destino}</p>
                    <p className="mt-1 text-sm text-white/85">{formatDate(t.dataInicio)}{t.dataFim ? ` – ${formatDate(t.dataFim)}` : ''}{dias ? ` · ${dias} dias` : ''}</p>
                  </div>
                </div>
              </DestinoFoto>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
