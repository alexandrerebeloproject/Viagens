import { useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Loader2, Pencil, Trash2 } from 'lucide-react'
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

export default function TripLayout() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const trip = useLiveQuery(() => db.trips.get(id), [id])
  const [editing, setEditing] = useState(false)
  const aGerar = useAGerar(id)
  const rota = useLocation().pathname.split('/').filter(Boolean)[2] ?? ''

  if (trip === undefined) return <div role="status" aria-label="A carregar a viagem" className="space-y-3"><div className="h-8 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700" /><div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" /><div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" /></div>
  if (!trip) return <p role="alert">Viagem não encontrada. <Link className="underline" to="/">Voltar às viagens</Link></p>

  const eRoteiro = !!trip.etapas?.length
  const eCidade = !!trip.filhaDe
  const tabs = eRoteiro ? [['', 'Roteiro'], ['ligacoes', 'Avião vs comboio']] as const : TABS

  return (
    <div className="space-y-4">
      <RoteiroBar trip={trip} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{trip.titulo}</h1>
          <p className="text-sm text-slate-500">{trip.origem} → {trip.destino} · {formatDate(trip.dataInicio)}{trip.dataFim ? ` – ${formatDate(trip.dataFim)}` : ''}</p>
        </div>
        <div className="flex gap-2">
          {!eRoteiro && <GerarTudoButton trip={trip} />}
          {!eRoteiro && <ConflictBell trip={trip} />}
          {!eCidade && <Button variant="secondary" onClick={() => setEditing((e) => !e)}><Pencil size={16} />{editing ? 'Fechar' : 'Editar'}</Button>}
          {!eCidade && <Button variant="danger" onClick={async () => { if (confirm(eRoteiro ? `Apagar o roteiro "${trip.titulo}" e TODAS as suas cidades? Esta ação não pode ser desfeita.` : `Apagar "${trip.titulo}"? Esta ação não pode ser desfeita.`)) { if (eRoteiro) await apagarRoteiro(trip); else await deleteTrip(trip.id); nav('/') } }}><Trash2 size={16} />Apagar</Button>}
        </div>
      </div>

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

      <nav aria-label="Módulos da viagem" className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
        {tabs.map(([path, label]) => (
          <NavLink key={path} end={path === ''} to={`/viagem/${trip.id}/${path}`}
            className={({ isActive }) => cn('whitespace-nowrap rounded-full px-3 py-1.5 text-sm', isActive ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-800')}>{aGerar.some((k) => ROTA_MODULO[k] === path) && <Loader2 size={12} className="mr-1 inline animate-spin" aria-label="a gerar" />}{label}</NavLink>
        ))}
      </nav>

      <GenerationBar trip={trip} />

      {!eRoteiro && PAGINA_POR_ROTA[rota] && <InsightsPanel trip={trip} pagina={PAGINA_POR_ROTA[rota]} />}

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
  )
}
