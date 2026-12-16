import { NavLink, Outlet } from 'react-router-dom'
import { Home, Plane, Ticket, CalendarSearch, Gauge, Plus, Scale, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'

const items = [
  { to: '/', label: 'Viagens', icon: Home, end: true },
  { to: '/em-viagem', label: 'Em viagem', icon: Ticket },
  { to: '/nova', label: 'Nova viagem', icon: Plus },
  { to: '/comparar', label: 'Comparar destinos', icon: Scale },
  { to: '/melhor-semana', label: 'Melhor semana', icon: CalendarSearch },
  { to: '/quota', label: 'Quota Gemini', icon: Gauge },
  { to: '/definicoes', label: 'Definições', icon: Settings },
]

const CURTO: Record<string, string> = { '/': 'Viagens', '/em-viagem': 'Viagem', '/nova': 'Nova', '/comparar': 'Comparar', '/melhor-semana': 'Semana', '/quota': 'Quota', '/definicoes': 'Ajustes' }

const link = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
    isActive ? 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100' : 'hover:bg-slate-200 dark:hover:bg-slate-800',
  )

export default function Layout() {
  return (
    <div className="min-h-screen md:flex">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow dark:focus:bg-slate-800">Saltar para o conteúdo</a>
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 p-4 md:block dark:border-slate-700">
        <div className="mb-6 flex items-center gap-2 text-lg font-bold"><Plane className="text-sky-500" /> Viagens</div>
        <nav className="space-y-1" aria-label="Principal">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={link}><Icon size={18} />{label}</NavLink>
          ))}
        </nav>
      </aside>
      <main id="conteudo" tabIndex={-1} className="flex-1 p-4 pb-24 md:p-8 md:pb-8"><Outlet /></main>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-slate-200 bg-white py-1 pb-[env(safe-area-inset-bottom)] md:hidden dark:border-slate-700 dark:bg-slate-900"
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex min-w-0 flex-1 flex-col items-center px-1 py-1 text-[11px]', isActive ? 'text-sky-700 dark:text-sky-400' : 'text-slate-500')}>
            <Icon size={20} aria-hidden="true" /><span aria-label={label}>{CURTO[to] ?? label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
