import { Suspense, useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Home, Plane, Ticket, CalendarSearch, Gauge, Plus, Scale, Settings, Volume2, VolumeX } from 'lucide-react'
import DialogHost from './DialogHost'
import FundoApp from './FundoApp'
import { useLiveQuery } from 'dexie-react-hooks'
import { iniciarSomDeToque, useSom } from '@/lib/sound'
import { db } from '@/lib/db'
import { atualizarCopiaAutomatica, copiaAutomaticaSuportada, pedirArmazenamentoPersistente } from '@/lib/copias'
import { cn } from '@/lib/utils'

const items = [
  { to: '/viagens', label: 'As minhas viagens', icon: Home, end: true },
  { to: '/em-viagem', label: 'Em viagem', icon: Ticket },
  { to: '/nova', label: 'Nova viagem', icon: Plus },
  { to: '/comparar', label: 'Comparar destinos', icon: Scale },
  { to: '/melhor-semana', label: 'Melhor semana', icon: CalendarSearch },
  { to: '/quota', label: 'Quota Gemini', icon: Gauge },
  { to: '/definicoes', label: 'Definições', icon: Settings },
]

const CURTO: Record<string, string> = { '/viagens': 'Viagens', '/em-viagem': 'Viagem', '/nova': 'Nova', '/comparar': 'Comparar', '/melhor-semana': 'Semana', '/quota': 'Quota', '/definicoes': 'Ajustes' }

/** Separador do cabeçalho: ícone por cima do nome; o ativo fica num «cartão» de vidro com rebordo dourado. */
const separador = ({ isActive }: { isActive: boolean }) =>
  cn(
    // Entre 1024 e 1279 px não cabem os nomes completos: usa os curtos.
    'group flex flex-col items-center gap-1 rounded-2xl border px-2 py-2 text-[11px] font-semibold transition duration-200 xl:min-w-[4.75rem] xl:px-3',
    isActive
      ? 'border-gold/70 bg-white/70 text-gold-deep shadow-[0_0_24px_-6px_rgb(226_184_107/.6)] dark:bg-white/10 dark:text-gold-soft'
      : 'border-transparent text-slate-600 hover:bg-white/50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[.07] dark:hover:text-white',
  )

export default function Layout() {
  const { pathname } = useLocation()
  const som = useSom()
  useEffect(() => iniciarSomDeToque(), [])
  // Pede ao browser para não apagar as viagens quando tiver pouco espaço.
  useEffect(() => { void pedirArmazenamentoPersistente() }, [])
  // Cópia automática: atualiza o ficheiro escolhido 10 s depois da última alteração.
  const ultimaAlteracao = useLiveQuery(async () => (await db.trips.orderBy('updatedAt').last())?.updatedAt, [])
  useEffect(() => {
    if (!copiaAutomaticaSuportada()) return
    const t = setTimeout(() => void atualizarCopiaAutomatica(), 10000)
    return () => clearTimeout(t)
  }, [ultimaAlteracao])
  return (
    <div className="min-h-screen">
      <FundoApp />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow dark:focus:bg-slate-800">Saltar para o conteúdo</a>
      <header className="sticky top-0 z-30 px-3 pt-3 md:px-6">
        <div className="vidro mx-auto flex max-w-7xl items-center gap-4 rounded-3xl bg-white/85 px-4 py-2.5 md:px-5 dark:bg-slate-950/80">
          <NavLink to="/" aria-label="Página inicial" className="flex shrink-0 items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-gold/50 bg-gradient-to-b from-[#c99a4e] to-[#8f6427] text-white shadow-[0_8px_24px_-8px_rgb(201_154_78/.8)]"><Plane size={20} className="-rotate-12" /></span>
            <span className="font-display text-xl font-medium uppercase leading-tight tracking-[0.12em] text-slate-900 dark:text-white">Rabbelo&apos;s <span className="text-gold-deep dark:text-gold">Travel</span></span>
          </NavLink>
          <span aria-hidden="true" className="hidden h-8 w-px bg-slate-300 lg:block dark:bg-white/15" />
          <nav className="hidden flex-1 items-center gap-1 lg:flex" aria-label="Principal">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} aria-label={label} title={label} className={separador}>
                <Icon size={18} className="transition group-hover:scale-110" aria-hidden="true" />
                <span className="whitespace-nowrap xl:hidden">{CURTO[to] ?? label}</span>
                <span className="hidden whitespace-nowrap xl:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
          <button type="button" onClick={som.alternar} aria-pressed={som.ativo} aria-label={som.ativo ? 'Desligar sons' : 'Ligar sons'} title={`Sons ${som.ativo ? 'ligados' : 'desligados'}`}
            className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-300/80 bg-white/50 text-slate-600 transition hover:border-gold lg:ml-0 dark:border-white/20 dark:bg-white/[.07] dark:text-slate-200">
            {som.ativo ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="min-w-0 p-3 pb-32 pt-5 md:p-6 lg:pb-12">
        <div key={pathname.split('/').slice(0, 3).join('/')} className="page-enter mx-auto max-w-7xl"><Suspense fallback={<div role="status" aria-label="A carregar" className="space-y-3"><div className="skeleton h-40 rounded-3xl" /><div className="skeleton h-10 w-2/3 rounded-full" /></div>}><Outlet /></Suspense></div>
      </main>
      {/* Doca inferior (telemóvel e tablet): mosaicos de vidro, com «Nova» em destaque ao centro */}
      <nav
        aria-label="Principal"
        className="vidro fixed inset-x-2 bottom-2 z-30 flex items-stretch gap-0.5 rounded-[1.75rem] p-1 pb-[calc(env(safe-area-inset-bottom)+0.25rem)] lg:hidden"
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn(
            'flex min-w-0 flex-auto flex-col items-center justify-center gap-0.5 rounded-2xl border py-1.5 text-[10px] font-semibold transition',
            to === '/nova'
              ? 'btn-ouro -my-3 py-3 ring-4 ring-white/40 dark:ring-slate-950/50'
              : isActive ? 'border-gold/60 bg-white/70 text-gold-deep dark:bg-white/10 dark:text-gold-soft' : 'border-transparent text-slate-500 dark:text-slate-300',
          )}>
            <Icon size={19} aria-hidden="true" /><span aria-label={label} className="max-w-full truncate">{CURTO[to] ?? label}</span>
          </NavLink>
        ))}
      </nav>
      <DialogHost />
    </div>
  )
}
