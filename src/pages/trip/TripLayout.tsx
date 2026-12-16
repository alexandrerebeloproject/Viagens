import { useState } from 'react'
import { confirmar } from '@/lib/dialogs'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bed, Brain as BrainIcon, CalendarDays, Compass, FileText, Heart, LayoutDashboard, Loader2, Map as MapIcon, Pencil, PiggyBank, Plane, Sparkles, Trash2, Train, Wand2 } from 'lucide-react'
import DestinoFoto from '@/components/DestinoFoto'
import { db, deleteTrip, saveTrip } from '@/lib/db'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import InsightsPanel, { ConflictBell } from '@/components/InsightsPanel'
import GenerationBar, { GerarTudoButton } from '@/components/GenerationBar'
import { ROTA_MODULO } from '@/lib/summary'
import { useAGerar } from '@/store/generationStore'
import RoteiroBar from '@/components/RoteiroBar'
import RoteiroForm from '@/components/RoteiroForm'
import { apagarRoteiro } from '@/lib/roteiro'
import Roteiro from './Roteiro'
import Ligacoes from './Ligacoes'
import Summary from './Summary'
import TripForm from '@/components/TripForm'
import { PAGINA_POR_ROTA } from '@/lib/insights'
import Overview from './Overview'
import Hotels from './Hotels'
import Transport from './Transport'
import Itinerary from './Itinerary'
import Brain from './Brain'
import Budget from './Budget'
import Concierge from './Concierge'
import Dashboard from './Dashboard'
import Plan from './Plan'
import Experiences from './Experiences'
import Choices from './Choices'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const TABS = [
  ['', 'Resumo'], ['planeador', 'Planeador'], ['itinerario', 'Itinerário'], ['hoteis', 'Hotéis'],
  ['transportes', 'Transportes'], ['orcamento', 'Orçamento'], ['experiencias', 'Experiências'], ['escolhas', 'Minhas escolhas'],
  ['cerebro', 'Segundo cérebro'], ['dashboard', 'Dashboard'], ['concierge', 'Plano total'], ['plano', 'Plano de viagem'],
] as const

const ICONE_ABA: Record<string, typeof Compass> = {
  '': Compass, planeador: MapIcon, itinerario: CalendarDays, hoteis: Bed, transportes: Train, orcamento: PiggyBank, experiencias: Sparkles,
  escolhas: Heart, cerebro: BrainIcon, dashboard: LayoutDashboard, concierge: Wand2, plano: FileText, ligacoes: Plane,
}

export default function TripLayout() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const trip = useLiveQuery(() => db.trips.get(id), [id])
  const [editing, setEditing] = useState(false)
  const aGerar = useAGerar(id)
  const rota = useLocation().pathname.split('/').filter(Boolean)[2] ?? ''

  if (trip === undefined) return <div role="status" aria-label="A carregar a viagem" className="space-y-3"><div className="skeleton h-56 rounded-3xl" /><div className="skeleton h-10 w-2/3 rounded-full" /><div className="skeleton h-40 rounded-2xl" /></div>
  if (!trip) return <p role="alert">Viagem não encontrada. <Link className="underline" to="/viagens">Voltar às viagens</Link></p>

  const eRoteiro = !!trip.etapas?.length
  const eCidade = !!trip.filhaDe
  const tabs = eRoteiro ? [['', 'Roteiro'], ['ligacoes', 'Avião vs comboio']] as const : TABS

  return (
    <div className="space-y-4">
      <RoteiroBar trip={trip} />
      <DestinoFoto destino={trip.etapas?.[0]?.cidade ?? trip.destino} className="min-h-56 rounded-3xl shadow-xl shadow-slate-900/20">
        <div className="flex min-h-56 flex-col justify-between gap-6 p-5 text-white sm:p-7">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white/20 px-3 py-1 backdrop-blur">{trip.origem} → {trip.destino}</span>
            {trip.dataInicio && <span className="rounded-full bg-white/20 px-3 py-1 backdrop-blur">{formatDate(trip.dataInicio)}{trip.dataFim ? ` – ${formatDate(trip.dataFim)}` : ''}</span>}
            {eRoteiro && <span className="rounded-full bg-violet-500/90 px-3 py-1">Roteiro · {trip.etapas!.length} cidades</span>}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="max-w-2xl text-3xl leading-tight drop-shadow-md sm:text-5xl">{trip.titulo}</h1>
            <div className="flex flex-wrap gap-2">
              {!eRoteiro && <GerarTudoButton trip={trip} />}
              {!eRoteiro && <ConflictBell trip={trip} />}
              {!eCidade && <Button variant="secondary" aria-label={editing ? 'Fechar' : 'Editar'} className="!border-white/40 !bg-white/20 !text-white" onClick={() => setEditing((e) => !e)}><Pencil size={16} /><span className="hidden sm:inline">{editing ? 'Fechar' : 'Editar'}</span></Button>}
              {!eCidade && <Button variant="danger" aria-label="Apagar" onClick={async () => { if (await confirmar(eRoteiro ? `Apagar o roteiro "${trip.titulo}" e TODAS as suas cidades? Esta ação não pode ser desfeita.` : `Apagar "${trip.titulo}"? Esta ação não pode ser desfeita.`)) { if (eRoteiro) await apagarRoteiro(trip); else await deleteTrip(trip.id); nav('/viagens') } }}><Trash2 size={16} /><span className="hidden sm:inline">Apagar</span></Button>}
            </div>
          </div>
        </div>
      </DestinoFoto>

      {eCidade && <p className="text-xs text-slate-500">Esta cidade faz parte de um roteiro: datas, origem e viajantes editam-se no roteiro (Visão geral → Editar).</p>}
      {editing && eRoteiro && (
        <Card>
          <RoteiroForm submitLabel="Guardar roteiro" existente={trip} regressoInicial={!!trip.regresso}
            etapasIniciais={trip.etapas!.map((e) => ({ id: e.id, cidade: e.cidade, diaInicio: e.diaInicio, diaFim: e.diaFim }))}
            initial={{ titulo: trip.titulo, origem: trip.origem, destino: trip.destino, dataInicio: trip.dataInicio, dataFim: trip.dataFim, flexivel: trip.flexivel, orcamentoTotal: trip.orcamentoTotal, moeda: trip.moeda, perfil: trip.perfil }}
            onDone={() => setEditing(false)} />
        </Card>
      )}
      {editing && !eRoteiro && (
        <Card>
          <TripForm
            submitLabel="Guardar alterações"
            initial={{ titulo: trip.titulo, origem: trip.origem, destino: trip.destino, dataInicio: trip.dataInicio, dataFim: trip.dataFim, flexivel: trip.flexivel, orcamentoTotal: trip.orcamentoTotal, moeda: trip.moeda, perfil: trip.perfil }}
            onSubmit={async (v) => { await saveTrip({ ...trip, ...v, titulo: v.titulo.trim() || `Viagem a ${v.destino}` }); setEditing(false) }}
          />
        </Card>
      )}

      <nav aria-label="Módulos da viagem" className="glass sticky top-2 z-20 -mx-1 flex gap-1 overflow-x-auto rounded-full p-1.5 shadow-lg shadow-slate-900/5 [scrollbar-width:none]">
        {tabs.map(([path, label]) => {
          const Icone = ICONE_ABA[path] ?? Compass
          return (
            <NavLink key={path} end={path === ''} to={`/viagem/${trip.id}/${path}`}
              className={({ isActive }) => cn('flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition duration-200', isActive ? 'bg-gradient-to-r from-sky-600 to-sky-500 text-white shadow-md shadow-sky-700/30' : 'text-slate-600 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800')}>
              {aGerar.some((k) => ROTA_MODULO[k] === path) ? <Loader2 size={15} className="animate-spin" aria-label="a gerar" /> : <Icone size={15} aria-hidden="true" />}{label}
            </NavLink>
          )
        })}
      </nav>

      <GenerationBar trip={trip} />

      {!eRoteiro && PAGINA_POR_ROTA[rota] && <InsightsPanel trip={trip} pagina={PAGINA_POR_ROTA[rota]} />}

      <div key={rota} className="page-enter">
      <Routes>
        <Route index element={eRoteiro ? <Roteiro trip={trip} /> : <Summary trip={trip} />} />
        <Route path="ligacoes" element={<Ligacoes trip={trip} />} />
        <Route path="planeador" element={<Overview trip={trip} />} />
        <Route path="hoteis" element={<Hotels trip={trip} />} />
        <Route path="transportes" element={<Transport trip={trip} />} />
        <Route path="itinerario" element={<Itinerary trip={trip} />} />
        <Route path="experiencias" element={<Experiences trip={trip} />} />
        <Route path="orcamento" element={<Budget trip={trip} />} />
        <Route path="escolhas" element={<Choices trip={trip} />} />
        <Route path="dashboard" element={<Dashboard trip={trip} />} />
        <Route path="concierge" element={<Concierge trip={trip} />} />
        <Route path="plano" element={<Plan trip={trip} />} />
        <Route path="cerebro" element={<Brain trip={trip} />} />
      </Routes>
      </div>
    </div>
  )
}
