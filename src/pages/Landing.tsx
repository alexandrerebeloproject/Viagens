import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Calendar, MapPin, Plane, Search, Users, Volume2, VolumeX } from 'lucide-react'
import fundo from '@/assets/fundo.jpg'
import DestinoFoto from '@/components/DestinoFoto'
import DialogHost from '@/components/DialogHost'
import { db } from '@/lib/db'
import { daysUntil, formatDate } from '@/lib/format'
import { iniciarSomDeToque, useSom } from '@/lib/sound'

const campo = 'w-full !rounded-none !border-0 !bg-transparent !px-0 !py-0 text-sm font-medium text-white placeholder:text-white/50 focus:!outline-none'

/** Página inicial: foto em ecrã inteiro, título grande e pesquisa para começar a planear. */
export default function Landing() {
  const nav = useNavigate()
  const som = useSom()
  const trips = useLiveQuery(() => db.trips.toArray(), [])
  const [f, setF] = useState({ origem: '', destino: '', dataInicio: '', dataFim: '', adultos: 2 })
  useEffect(() => iniciarSomDeToque(), [])

  const viagens = (trips ?? []).filter((t) => !t.filhaDe)
  const proxima = viagens.filter((t) => (daysUntil(t.dataInicio) ?? -1) >= 0).sort((a, b) => (a.dataInicio ?? '').localeCompare(b.dataInicio ?? ''))[0]
  const todas = trips ?? []
  const stats: [string, string | number][] = [
    ['Viagens', viagens.length],
    ['Roteiros com várias cidades', viagens.filter((t) => t.etapas?.length).length],
    ['Escolhas feitas', todas.reduce((n, t) => n + (t.escolhas?.length ?? 0), 0)],
    ['Reservas por fazer', todas.reduce((n, t) => n + t.bookings.filter((b) => b.estado === 'por_reservar').length, 0)],
    ['Planos prontos para a viagem', viagens.filter((t) => t.planoFinal).length],
  ]
  const set = (k: keyof typeof f, v: string | number) => setF((x) => ({ ...x, [k]: v }))
  const planear = (e: React.FormEvent) => {
    e.preventDefault()
    nav('/nova', { state: { origem: f.origem.trim(), destino: f.destino.trim(), dataInicio: f.dataInicio || undefined, dataFim: f.dataFim || undefined, adultos: f.adultos } })
  }

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-slate-950 text-white">
      <img src={fundo} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover brightness-[0.85] contrast-[1.05] saturate-[1.05]" style={{ animation: 'ken 40s ease-in-out infinite alternate' }} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/30 via-transparent to-transparent" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/30" />

      <header className="flex items-center justify-between p-5 sm:px-10">
        <Link to="/" aria-label="Rabbelo&apos;s Travel" className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-gold/50 bg-gradient-to-b from-[#c99a4e] to-[#8f6427] shadow-[0_8px_24px_-8px_rgb(201_154_78/.8)]"><Plane size={20} className="-rotate-12" /></span></Link>
        <nav aria-label="Início" className="flex items-center gap-2 text-sm font-semibold">
          <button type="button" onClick={som.alternar} aria-pressed={som.ativo} aria-label={som.ativo ? 'Desligar sons' : 'Ligar sons'} className="rounded-xl border border-white/20 bg-slate-950/35 p-2.5 backdrop-blur-xl hover:border-gold/60">{som.ativo ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
          <Link to="/viagens" className="rounded-xl border border-white/20 bg-slate-950/35 px-4 py-2.5 backdrop-blur-xl hover:border-gold/60">As minhas viagens</Link>
          <Link to="/em-viagem" className="hidden rounded-xl border border-white/20 bg-slate-950/35 px-4 py-2.5 backdrop-blur-xl hover:border-gold/60 sm:block">Em viagem</Link>
        </nav>
      </header>

      <main className="flex min-h-[calc(100vh-5.5rem)] flex-col justify-between px-5 pb-6 pt-6 sm:px-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-start">
          <div className="max-w-4xl">
            <p className="sobretitulo anim-up mb-5 !text-gold">O teu guia de viagens pessoal</p>
            <h1 className="anim-up text-5xl font-medium leading-[1.02] [text-shadow:0_2px_24px_rgb(0_0_0/.45)] sm:text-7xl lg:text-8xl">Rabbelo's Travel</h1>
            <p className="anim-up mt-6 max-w-md text-lg text-white/85" style={{ '--d': '.12s' } as React.CSSProperties}>Das cidades vibrantes aos cumes mais altos: planeia, compara e leva tudo contigo.</p>
          </div>
          {proxima && (
            <Link to={`/viagem/${proxima.id}`} className="anim-up group hidden w-72 lg:block" style={{ '--d': '.3s' } as React.CSSProperties}>
              <DestinoFoto destino={proxima.etapas?.[0]?.cidade ?? proxima.destino} className="h-44 rounded-3xl ring-1 ring-white/30 transition group-hover:-translate-y-1">
                <div className="flex h-full flex-col justify-end p-4"><p className="text-xs font-semibold uppercase tracking-widest text-gold-soft">A seguir · {daysUntil(proxima.dataInicio)} dia(s)</p><p className="font-display text-xl">{proxima.titulo}</p><p className="text-xs text-white/80">{formatDate(proxima.dataInicio)}</p></div>
              </DestinoFoto>
            </Link>
          )}
        </div>

        <div className="mt-10 space-y-6">
          <ul aria-label="Resumo" className="anim-up vidro-escuro w-full max-w-xs space-y-2.5 rounded-2xl p-4 text-sm" style={{ '--d': '.2s' } as React.CSSProperties}>
            {stats.map(([l, n]) => <li key={l} className="flex items-center justify-between gap-4 border-b border-white/15 pb-1.5"><span className="font-semibold">{l}</span><span className="text-white/70">{n}</span></li>)}
          </ul>

          <form onSubmit={planear} aria-label="Planear uma viagem" className="anim-up grid overflow-hidden vidro-escuro rounded-3xl sm:grid-cols-2 lg:grid-cols-[1.1fr_1.1fr_1.4fr_.8fr_auto]" style={{ '--d': '.35s' } as React.CSSProperties}>
            <label className="flex flex-col gap-1 border-b border-white/10 px-5 py-4 sm:border-r lg:border-b-0"><span className="flex items-center gap-1.5 text-xs font-medium text-white/70"><MapPin size={13} />Origem</span><input className={campo} value={f.origem} onChange={(e) => set('origem', e.target.value)} placeholder="Lisboa" /></label>
            <label className="flex flex-col gap-1 border-b border-white/10 px-5 py-4 lg:border-b-0 lg:border-r"><span className="flex items-center gap-1.5 text-xs font-medium text-white/70"><Search size={13} />Destino</span><input className={campo} value={f.destino} onChange={(e) => set('destino', e.target.value)} placeholder="Roma, Itália" /></label>
            <div className="flex flex-col gap-1 border-b border-white/10 px-5 py-4 sm:border-r lg:border-b-0"><span className="flex items-center gap-1.5 text-xs font-medium text-white/70"><Calendar size={13} />Datas</span>
              <span className="flex items-center gap-2"><input aria-label="Data de início" type="date" className={`${campo} [color-scheme:dark]`} value={f.dataInicio} onChange={(e) => set('dataInicio', e.target.value)} /><span className="text-white/40">→</span><input aria-label="Data de fim" type="date" min={f.dataInicio} className={`${campo} [color-scheme:dark]`} value={f.dataFim} onChange={(e) => set('dataFim', e.target.value)} /></span></div>
            <label className="flex flex-col gap-1 border-b border-white/10 px-5 py-4 lg:border-b-0 lg:border-r"><span className="flex items-center gap-1.5 text-xs font-medium text-white/70"><Users size={13} />Viajantes</span>
              <select className={`${campo} [&>option]:text-slate-900`} value={f.adultos} onChange={(e) => set('adultos', Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} adulto{n > 1 ? 's' : ''}</option>)}</select></label>
            <button type="submit" className="btn-ouro m-2 flex items-center justify-center gap-2 rounded-2xl px-8 py-4 text-sm font-bold transition active:scale-[.98] sm:col-span-2 lg:col-span-1">Planear viagem<ArrowRight size={16} /></button>
          </form>
        </div>
      </main>
      <DialogHost />
    </div>
  )
}
