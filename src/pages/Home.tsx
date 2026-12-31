import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, CalendarClock, ChevronRight, ClipboardList, Compass, Download, MapPin, Plus, ShieldAlert, ShieldCheck, Ticket, Upload } from 'lucide-react'
import DestinoFoto from '@/components/DestinoFoto'
import RotaMapa, { useCoordenadas } from '@/components/RotaMapa'
import { nomesDaRota } from '@/lib/pontosRota'
import { db, exportBackup, importTrips } from '@/lib/db'
import { avisoCopia, registarCopia, retomarCopiaAutomatica, useEstadoCopia } from '@/lib/copias'
import { useSettings } from '@/store/settingsStore'
import Lembretes from '@/components/Lembretes'
import { daysBetween, daysUntil, formatDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { downloadText } from '@/lib/download'

export default function Home() {
  const trips = useLiveQuery(() => db.trips.orderBy('updatedAt').reverse().toArray(), [])
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const ultimaCopia = useSettings((st) => st.settings.ultimaCopia)
  const estadoCopia = useEstadoCopia()
  const exportar = async () => {
    downloadText(await exportBackup(trips ?? []), 'viagens-backup.json', 'application/json')
    await registarCopia()
  }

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
  const [selId, setSelId] = useState<string>()
  const sel = visiveis.find((t) => t.id === selId) ?? visiveis[0]
  const nomes = sel ? nomesDaRota(sel) : []
  const pontos = useCoordenadas(nomes)
  const futuras = visiveis.filter((t) => (daysUntil(t.dataInicio) ?? -1) >= 0).sort((a, b) => (a.dataInicio ?? '').localeCompare(b.dataInicio ?? ''))
  const proxima = futuras[0]
  const porReservar = visiveis.reduce((n, t) => n + t.bookings.filter((b) => b.estado === 'por_reservar').length, 0)
  const atraso = (d: number) => ({ '--d': `${d}s` }) as React.CSSProperties
  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-white/15 bg-slate-950 text-white shadow-[0_40px_80px_-40px_rgba(0,0,0,.9)]">
        <RotaMapa pontos={pontos} className="absolute inset-0 -z-10 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/85 via-slate-950/30 to-slate-950/10" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/30" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-[radial-gradient(ellipse_at_40%_100%,rgb(226_184_107/.22),transparent_70%)]" />
        <div className="grid min-h-[30rem] gap-6 p-5 sm:p-9 lg:min-h-[calc(100svh-8rem)] lg:grid-cols-[1fr_19rem]">
          <div className="flex flex-col justify-between gap-8">
            <div className="max-w-xl space-y-4">
              <p className="sobretitulo anim-up !text-gold">O teu consultor de viagens</p>
              <h1 className="anim-up text-5xl font-medium leading-[1.02] [text-shadow:0_2px_30px_rgb(0_0_0/.5)] sm:text-7xl" style={atraso(0.08)}>As minhas viagens</h1>
              <p className="anim-up max-w-md text-base text-white/80 sm:text-lg" style={atraso(0.14)}>Planeia cada destino, guarda as escolhas e leva tudo contigo.</p>
              <div className="anim-up flex flex-wrap gap-2 pt-1" style={atraso(0.2)}>
                <Link to="/nova"><Button className="px-5 py-2.5"><Plus size={16} />Nova viagem<ArrowRight size={16} /></Button></Link>
                <Button variant="secondary" className="!border-white/25 !bg-white/10 !text-white" onClick={() => fileRef.current?.click()}><Download size={16} />Importar</Button>
                <Button variant="secondary" className="!border-white/25 !bg-white/10 !text-white" disabled={!trips?.length} onClick={() => void exportar()}><Upload size={16} />Exportar</Button>
              </div>
            </div>
            {sel && (
              <div className="anim-up space-y-3" style={atraso(0.3)}>
                <div className="vidro-escuro flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 pl-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs text-white/65"><MapPin size={13} aria-hidden="true" />{nomesDaRota(sel).join(' → ')}</p>
                    <p className="truncate font-display text-2xl">{sel.titulo}</p>
                    {sel.dataInicio && <p className="text-xs text-white/65">{formatDate(sel.dataInicio)}{sel.dataFim ? ` – ${formatDate(sel.dataFim)}` : ''}</p>}
                  </div>
                  <Link to={`/viagem/${sel.id}`}><Button variant="secondary" className="!border-white/25 !bg-white/10 !text-white">Abrir viagem<ArrowRight size={16} /></Button></Link>
                </div>
                {visiveis.length > 1 && (
                  <div role="tablist" aria-label="Escolher viagem no mapa" className="flex flex-wrap gap-2">
                    {visiveis.map((t) => <button key={t.id} role="tab" type="button" aria-selected={t.id === sel?.id} onClick={() => setSelId(t.id)} className={`rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur transition ${t.id === sel?.id ? 'border-gold/70 bg-gold/20 text-gold-soft' : 'border-white/15 bg-white/[.06] text-white/75 hover:bg-white/15'}`}>{t.titulo}</button>)}
                  </div>
                )}
              </div>
            )}
          </div>
          {/* Painéis de vidro a flutuar sobre o mapa */}
          <aside aria-label="Em destaque" className="flex flex-col gap-3">
            <div className="anim-up vidro-escuro flex items-center gap-3 rounded-2xl p-4" style={atraso(0.15)}>
              <CalendarClock size={30} className="text-gold" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-3xl leading-none">{proxima ? (daysUntil(proxima.dataInicio) === 0 ? 'Hoje' : `${daysUntil(proxima.dataInicio)} dias`) : '—'}</p>
                <p className="mt-1 truncate text-xs text-white/65">{proxima ? `até ${proxima.titulo}` : 'Sem partidas marcadas'}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Link to="/em-viagem" className="anim-up vidro-escuro group flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-gold/60" style={atraso(0.2)}>
                <Ticket size={18} className="text-gold-soft" aria-hidden="true" /><span className="flex-1 text-sm font-semibold">Em viagem</span><ChevronRight size={16} className="text-white/60 transition group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <div className="anim-up vidro-escuro flex items-center gap-3 rounded-2xl p-3.5" style={atraso(0.25)}>
                <ClipboardList size={18} className="text-gold-soft" aria-hidden="true" /><span className="flex-1 text-sm font-semibold">Por reservar</span><span className="font-display text-lg">{porReservar}</span>
              </div>
            </div>
            {futuras.length > 0 && (
              <div className="anim-up vidro-escuro hidden rounded-2xl p-3 lg:block" style={atraso(0.3)}>
                <p className="mb-2 flex items-center justify-between px-1 text-xs font-semibold"><span>Próximas partidas</span><span className="text-white/50">{futuras.length}</span></p>
                <ul className="space-y-1.5">
                  {futuras.slice(0, 3).map((t) => (
                    <li key={t.id}>
                      <Link to={`/viagem/${t.id}`} onMouseEnter={() => setSelId(t.id)} onFocus={() => setSelId(t.id)} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-white/10">
                        <DestinoFoto destino={t.etapas?.[0]?.cidade ?? t.destino} zoom={false} className="h-11 w-11 shrink-0 rounded-lg" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{t.titulo}</span><span className="block text-[11px] text-white/60">{formatDate(t.dataInicio)}</span></span>
                        <span className="text-[11px] font-semibold text-gold-soft">{daysUntil(t.dataInicio)} d</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Importar ficheiro" onChange={(e) => void onImport(e.target.files?.[0])} />
      </section>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      <Lembretes trips={visiveis} />
      {(() => {
        if (estadoCopia.estado === 'permissao') return (
          <div role="status" className="vidro flex flex-wrap items-center justify-between gap-3 rounded-2xl border-gold/40 p-3 text-sm">
            <span className="flex items-center gap-2"><ShieldCheck size={18} className="text-gold" aria-hidden="true" />A cópia automática para «{estadoCopia.ficheiro}» está em pausa: o browser pede autorização de novo.</span>
            <Button variant="secondary" onClick={() => void retomarCopiaAutomatica()}>Retomar cópia</Button>
          </div>
        )
        const aviso = avisoCopia({ ultimaCopia, ultimaAlteracao: trips?.[0]?.updatedAt, nViagens: trips?.length ?? 0 })
        return aviso && estadoCopia.estado !== 'ok' ? (
          <div role="status" className="vidro flex flex-wrap items-center justify-between gap-3 rounded-2xl border-amber-400/50 p-3 text-sm">
            <span className="flex items-center gap-2"><ShieldAlert size={18} className="text-amber-500" aria-hidden="true" />{aviso}</span>
            <span className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void exportar()}><Upload size={16} />Exportar agora</Button>
              <Link to="/definicoes#copias"><Button variant="secondary">Cópia automática</Button></Link>
            </span>
          </div>
        ) : null
      })()}
      {trips && trips.length === 0 && (
        <Card className="space-y-3 py-10 text-center"><Compass size={40} className="mx-auto text-gold" style={{ animation: 'float 4s ease-in-out infinite' }} /><p>Ainda não tens viagens.</p><Link to="/nova"><Button>Planear a primeira viagem</Button></Link></Card>
      )}
      {visiveis.length > 0 && <h2 className="sobretitulo pt-2">Viagens programadas</h2>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((t, i) => {
          const until = daysUntil(t.dataInicio)
          const dias = daysBetween(t.dataInicio, t.dataFim)
          return (
            <Link key={t.id} to={`/viagem/${t.id}`} onMouseEnter={() => setSelId(t.id)} onFocus={() => setSelId(t.id)} className="anim-up group" style={atraso(Math.min(i, 8) * 0.06)}>
              <DestinoFoto destino={t.etapas?.[0]?.cidade ?? t.destino} className="h-80 rounded-[1.75rem] border border-white/20 shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)] transition duration-300 group-hover:-translate-y-1 group-hover:border-gold/60">
                <div className="flex h-full flex-col justify-between p-3 text-white">
                  <div className="flex flex-wrap gap-2 p-1 text-[11px] font-semibold">
                    {until !== undefined && until >= 0 && <span className="rounded-full border border-gold/50 bg-slate-950/45 px-3 py-1 text-gold-soft backdrop-blur-md">Faltam {until} dia(s)</span>}
                    {t.etapas?.length ? <span className="rounded-full border border-white/25 bg-slate-950/45 px-3 py-1 backdrop-blur-md">Roteiro · {t.etapas.length} cidades</span> : null}
                  </div>
                  <div className="vidro-escuro flex items-end gap-3 rounded-2xl p-3.5">
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-xl font-medium leading-tight">{t.titulo}</h2>
                      <p className="truncate text-xs text-white/75">{t.origem} → {t.destino}</p>
                      <p className="mt-0.5 text-xs text-white/75">{formatDate(t.dataInicio)}{t.dataFim ? ` – ${formatDate(t.dataFim)}` : ''}{dias ? ` · ${dias} dias` : ''}</p>
                    </div>
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 transition group-hover:border-gold group-hover:bg-gold/25"><ArrowRight size={16} /></span>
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
