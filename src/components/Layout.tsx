import { Suspense, useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Home, Plane, Ticket, CalendarSearch, Gauge, Plus, Scale, Settings, Volume2, VolumeX } from 'lucide-react'
import DialogHost from './DialogHost'
import FundoApp from './FundoApp'
import { iniciarSomDeToque, useSom } from '@/lib/sound'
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

const link = ({ isActive }: { isActive: boolean }) =>
  cn(
    'group flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition duration-200',
    isActive ? 'bg-gradient-to-r from-sky-600 to-sky-500 text-white shadow-md shadow-sky-700/30' : 'text-slate-600 hover:bg-white/70 hover:text-sky-800 dark:text-slate-300 dark:hover:bg-slate-800',
  )

export default function Layout() {
  const { pathname } = useLocation()
  const som = useSom()
  useEffect(() => iniciarSomDeToque(), [])
  return (
    <div className="min-h-screen md:flex">
      <FundoApp />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow dark:focus:bg-slate-800">Saltar para o conteúdo</a>
      <aside className="glass sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-y-0 border-l-0 p-5 md:flex">
        <NavLink to="/" aria-label="Página inicial" className="mb-8 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sun-soft to-sun text-white shadow-lg shadow-orange-500/30"><Plane size={22} className="-rotate-12" /></span>
          <span className="font-display text-xl font-semibold leading-tight tracking-tight">Rabbelo&apos;s Travel</span>
        </NavLink>
        <nav className="space-y-1" aria-label="Principal">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={link}><Icon size={18} className="transition group-hover:scale-110" />{label}</NavLink>
          ))}
        </nav>
        <button type="button" onClick={som.alternar} aria-pressed={som.ativo} className="mt-auto flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800">
          {som.ativo ? <Volume2 size={16} /> : <VolumeX size={16} />}Sons {som.ativo ? 'ligados' : 'desligados'}
        </button>
      </aside>
      <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 p-4 pb-28 md:p-8 md:pb-10">
        <div key={pathname.split('/').slice(0, 3).join('/')} className="page-enter mx-auto max-w-6xl"><Suspense fallback={<div role="status" aria-label="A carregar" className="space-y-3"><div className="skeleton h-40 rounded-3xl" /><div className="skeleton h-10 w-2/3 rounded-full" /></div>}><Outlet /></Suspense></div>
      </main>
      <nav
        aria-label="Principal"
        className="glass fixed inset-x-3 bottom-3 z-10 flex justify-around rounded-3xl p-1.5 pb-[calc(env(safe-area-inset-bottom)+0.375rem)] shadow-xl shadow-slate-900/10 md:hidden"
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex min-w-0 flex-1 flex-col items-center rounded-2xl px-1 py-1.5 text-[10px] font-semibold transition', isActive ? 'bg-sky-600 text-white shadow-md' : 'text-slate-500')}>
            <Icon size={19} aria-hidden="true" /><span aria-label={label}>{CURTO[to] ?? label}</span>
          </NavLink>
        ))}
      </nav>
      <DialogHost />
    </div>
  )
}
