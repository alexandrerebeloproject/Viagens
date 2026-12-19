import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { avisar, confirmar } from '@/lib/dialogs'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bed, Brain as BrainIcon, CalendarDays, Compass, FileText, Heart, ImageOff, ImagePlus, LayoutDashboard, Loader2, Map as MapIcon, MoreHorizontal, Pencil, PiggyBank, Plane, Sparkles, Trash2, Train, Wand2 } from 'lucide-react'
import CapaViagem, { useCapaUrl } from '@/components/CapaViagem'
import { apagarCapa, atualizarCapaSeMudou, criarCapa, useEstadoCapa } from '@/lib/capa'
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
  ['cerebro', 'Segundo cérebro'], ['dashboard', 'Dashboard'], ['concierge', 'Plano total'], ['plano', 'Guia offline'],
] as const

/** Separadores agrupados por fase da viagem (menos ruído do que 12 separadores soltos). */
const GRUPOS: [string, string[]][] = [
  ['Planear', ['', 'planeador', 'itinerario']],
  ['Reservar', ['hoteis', 'transportes', 'experiencias']],
  ['Dinheiro', ['orcamento', 'escolhas']],
  ['Análise', ['cerebro', 'dashboard']],
  ['Levar', ['concierge', 'plano']],
]

/** Menu «⋯» com ações raras ou perigosas (apagar), para não ficarem ao lado de «Editar». */
interface OpcaoMenu { rotulo: string; icone: typeof Trash2; onClick: () => void; disabled?: boolean }

function MaisOpcoes({ onApagar, rotulo, opcoes = [] }: { onApagar: () => void; rotulo: string; opcoes?: OpcaoMenu[] }) {
  const [pos, setPos] = useState<{ top: number; right: number }>()
  const aberto = !!pos
  const setAberto = (v: boolean | ((a: boolean) => boolean)) => {
    const abrir = typeof v === 'function' ? v(aberto) : v
    const r = ref.current?.getBoundingClientRect()
    setPos(abrir && r ? { top: r.bottom + 8, right: window.innerWidth - r.right } : undefined)
  }
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fechar = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node) && !menuRef.current?.contains(e.target as Node)) setPos(undefined) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(undefined) }
    const rolar = () => setPos(undefined)
    document.addEventListener('mousedown', fechar); document.addEventListener('keydown', esc); window.addEventListener('scroll', rolar)
    return () => { document.removeEventListener('mousedown', fechar); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', rolar) }
  }, [aberto])
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="Mais opções" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}
        className="inline-flex items-center rounded-xl border border-white/30 bg-white/15 p-2.5 text-white backdrop-blur-xl transition hover:border-gold/60 hover:bg-white/25 active:scale-95">
        <MoreHorizontal size={18} />
      </button>
      {pos && createPortal(
        <div ref={menuRef} role="menu" style={{ top: pos.top, right: pos.right }} className="anim-pop fixed z-50 w-64 rounded-2xl border border-slate-200 bg-white/95 p-1.5 text-sm text-slate-800 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/90 dark:text-slate-100">
          {opcoes.map((o) => (
            <button key={o.rotulo} type="button" role="menuitem" disabled={o.disabled} onClick={() => { setAberto(false); o.onClick() }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-white/10">
              <o.icone size={16} />{o.rotulo}
            </button>
          ))}
          <button type="button" role="menuitem" onClick={() => { setAberto(false); onApagar() }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50">
            <Trash2 size={16} />{rotulo}
          </button>
        </div>, document.body,
      )}
    </div>
  )
}

const ICONE_ABA: Record<string, typeof Compass> = {
  '': Compass, planeador: MapIcon, itinerario: CalendarDays, hoteis: Bed, transportes: Train, orcamento: PiggyBank, experiencias: Sparkles,
  escolhas: Heart, cerebro: BrainIcon, dashboard: LayoutDashboard, concierge: Wand2, plano: FileText, ligacoes: Plane,
}

function TabLink({ tripId, path, label, aGerar }: { tripId: string; path: string; label: string; aGerar: string[] }) {
  const Icone = ICONE_ABA[path] ?? Compass
  return (
    <NavLink end={path === ''} to={`/viagem/${tripId}/${path}`}
      className={({ isActive }) => cn('flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-sm font-semibold transition duration-200', isActive ? 'border-gold/70 bg-white/70 text-gold-deep shadow-[0_0_20px_-6px_rgb(226_184_107/.6)] dark:bg-white/10 dark:text-gold-soft' : 'border-transparent text-slate-600 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/[.07] dark:hover:text-white')}>
      {aGerar.some((k) => ROTA_MODULO[k as keyof typeof ROTA_MODULO] === path) ? <Loader2 size={15} className="animate-spin" aria-label="a gerar" /> : <Icone size={15} aria-hidden="true" />}{label}
    </NavLink>
  )
}

/** Barra de separadores: agrupada por fase; no telemóvel desliza na horizontal (com esbatido nas pontas) e centra o separador ativo. */
function ModulosNav({ tripId, tabs, rota, aGerar }: { tripId: string; tabs: readonly (readonly [string, string])[]; rota: string; aGerar: string[] }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('a[aria-current="page"]')
    el?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [rota])
  const label = (p: string) => tabs.find(([k]) => k === p)?.[1]
  const agrupados = tabs.length > 4
  return (
    <nav ref={ref} aria-label="Módulos da viagem"
      className="vidro sticky top-[5.25rem] z-20 bg-white/85 dark:bg-slate-950/80 -mx-1 flex items-center gap-1 overflow-x-auto rounded-2xl p-1.5 [mask-image:linear-gradient(90deg,transparent,#000_1.25rem,#000_calc(100%-1.25rem),transparent)] [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:rounded-3xl lg:[mask-image:none]">
      {agrupados ? GRUPOS.map(([g, paths], i) => (
        <div key={g} role="group" aria-label={g} className={cn('flex shrink-0 items-center gap-1', i > 0 && 'border-l border-slate-300/70 pl-1 dark:border-white/10')}>
          <span aria-hidden="true" className="hidden px-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-deep/80 xl:inline dark:text-gold/70">{g}</span>
          {paths.filter(label).map((p) => <TabLink key={p} tripId={tripId} path={p} label={label(p)!} aGerar={aGerar} />)}
        </div>
      )) : tabs.map(([p, l]) => <TabLink key={p} tripId={tripId} path={p} label={l} aGerar={aGerar} />)}
    </nav>
  )
}

export default function TripLayout() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const trip = useLiveQuery(() => db.trips.get(id), [id])
  const [editing, setEditing] = useState(false)
  const aGerar = useAGerar(id)
  const rota = useLocation().pathname.split('/').filter(Boolean)[2] ?? ''
  const estadoCapa = useEstadoCapa(id)
  const temCapa = !!useCapaUrl(id)

  if (trip === undefined) return <div role="status" aria-label="A carregar a viagem" className="space-y-3"><div className="skeleton h-56 rounded-3xl" /><div className="skeleton h-10 w-2/3 rounded-full" /><div className="skeleton h-40 rounded-2xl" /></div>
  if (!trip) return <p role="alert">Viagem não encontrada. <Link className="underline" to="/viagens">Voltar às viagens</Link></p>

  const eRoteiro = !!trip.etapas?.length
  const eCidade = !!trip.filhaDe
  const tabs = eRoteiro ? [['', 'Roteiro'], ['ligacoes', 'Avião vs comboio']] as const : TABS

  return (
    <div className="space-y-4">
      <RoteiroBar trip={trip} />
      <CapaViagem trip={trip} className="min-h-72 rounded-[2rem] border border-white/15 shadow-[0_40px_80px_-40px_rgba(0,0,0,.9)]">
        <div className="absolute inset-0 -z-0 bg-gradient-to-r from-slate-950/70 via-slate-950/20 to-transparent" />
        <div className="relative flex min-h-72 flex-col justify-between gap-6 p-5 text-white sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full border border-white/20 bg-slate-950/40 px-3 py-1 backdrop-blur-md">{trip.origem} → {trip.destino}</span>
            {trip.dataInicio && <span className="rounded-full border border-white/20 bg-slate-950/40 px-3 py-1 backdrop-blur-md">{formatDate(trip.dataInicio)}{trip.dataFim ? ` – ${formatDate(trip.dataFim)}` : ''}</span>}
            {eRoteiro && <span className="rounded-full border border-gold/50 bg-slate-950/40 px-3 py-1 text-gold-soft backdrop-blur-md">Roteiro · {trip.etapas!.length} cidades</span>}
            {estadoCapa?.aGerar && <span role="status" className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/40 px-3 py-1 backdrop-blur-md"><Loader2 size={13} className="animate-spin" />A criar a capa com IA…</span>}
            {estadoCapa?.erro && <button type="button" onClick={() => void avisar(estadoCapa.erro!, 'Não foi possível criar a capa')} className="rounded-full border border-red-300/50 bg-slate-950/40 px-3 py-1 text-red-200 backdrop-blur-md">A capa com IA falhou — ver porquê</button>}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="sobretitulo !text-gold">{eRoteiro ? 'Roteiro' : eCidade ? 'Cidade do roteiro' : 'Viagem programada'}</p>
              <h1 className="text-4xl font-medium leading-[1.05] [text-shadow:0_2px_30px_rgb(0_0_0/.55)] sm:text-6xl">{trip.titulo}</h1>
            </div>
            <div className="vidro-escuro flex flex-wrap gap-2 rounded-2xl p-1.5">
              {!eRoteiro && <GerarTudoButton trip={trip} />}
              {!eRoteiro && <ConflictBell trip={trip} />}
              {!eCidade && <Button variant="secondary" aria-label={editing ? 'Fechar' : 'Editar'} className="!border-white/30 !bg-white/15 !text-white" onClick={() => setEditing((e) => !e)}><Pencil size={16} /><span className="hidden sm:inline">{editing ? 'Fechar' : 'Editar'}</span></Button>}
              {!eCidade && <MaisOpcoes opcoes={[
                { rotulo: temCapa ? 'Refazer capa com IA' : 'Criar capa com IA', icone: ImagePlus, disabled: estadoCapa?.aGerar, onClick: () => { criarCapa(trip).catch((e: Error) => avisar(e.message, 'Não foi possível criar a capa')) } },
                ...(temCapa ? [{ rotulo: 'Voltar à foto do destino', icone: ImageOff, onClick: () => { void apagarCapa(trip.id) } }] : []),
              ]} rotulo={eRoteiro ? 'Apagar roteiro' : 'Apagar viagem'} onApagar={async () => { if (await confirmar(eRoteiro ? `Apagar o roteiro "${trip.titulo}" e TODAS as suas cidades? Esta ação não pode ser desfeita.` : `Apagar "${trip.titulo}"? Esta ação não pode ser desfeita.`)) { if (eRoteiro) await apagarRoteiro(trip); else await deleteTrip(trip.id); nav('/viagens') } }} />}
            </div>
          </div>
        </div>
      </CapaViagem>

      {eCidade && <p className="text-xs text-slate-500">Esta cidade faz parte de um roteiro: datas, origem e viajantes editam-se no roteiro (Visão geral → Editar).</p>}
      {editing && eRoteiro && (
        <Card>
          <RoteiroForm submitLabel="Guardar roteiro" existente={trip} regressoInicial={!!trip.regresso}
            etapasIniciais={trip.etapas!.map((e) => ({ id: e.id, cidade: e.cidade, diaInicio: e.diaInicio, diaFim: e.diaFim }))}
            initial={{ titulo: trip.titulo, origem: trip.origem, destino: trip.destino, dataInicio: trip.dataInicio, dataFim: trip.dataFim, flexivel: trip.flexivel, orcamentoTotal: trip.orcamentoTotal, moeda: trip.moeda, perfil: trip.perfil }}
            onDone={(t) => { setEditing(false); void atualizarCapaSeMudou(t) }} />
        </Card>
      )}
      {editing && !eRoteiro && (
        <Card>
          <TripForm
            submitLabel="Guardar alterações"
            initial={{ titulo: trip.titulo, origem: trip.origem, destino: trip.destino, dataInicio: trip.dataInicio, dataFim: trip.dataFim, flexivel: trip.flexivel, orcamentoTotal: trip.orcamentoTotal, moeda: trip.moeda, perfil: trip.perfil }}
            onSubmit={async (v) => { const nova = { ...trip, ...v, titulo: v.titulo.trim() || `Viagem a ${v.destino}` }; await saveTrip(nova); setEditing(false); void atualizarCapaSeMudou(nova) }}
          />
        </Card>
      )}

      <ModulosNav tripId={trip.id} tabs={tabs} rota={rota} aGerar={aGerar} />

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
