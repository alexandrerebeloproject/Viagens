import { useState } from 'react'
import { Upload } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CalendarDays, Lightbulb, Plane, Ticket, TrendingUp, Wallet } from 'lucide-react'
import { Stat } from '@/components/ui/Stat'
import Forecast from '@/components/Forecast'
import Disclaimer from '@/components/Disclaimer'
import { InsightCard } from '@/components/InsightsPanel'
import SugestoesBagagem from '@/components/SugestoesBagagem'
import { Section } from '@/components/Section'
import { eConflito, todosInsights } from '@/lib/insights'
import { DiasBarras, GastoDonut, Map } from '@/components/Lazy'
import { BookingsManager, ChecklistManager, ContactsManager } from '@/components/TripLists'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { documentosUrgentes, eventosCalendario, agruparPorData, gastoPorCategoria, gastoPorDia, kpis, marcadores, previsaoAplicavel } from '@/lib/dashboard'
import { patchTrip } from '@/lib/db'
import { documentosDoPlaneador } from '@/lib/conciergeActions'
import { downloadBlob, downloadText } from '@/lib/download'
import { buildIcs } from '@/lib/export/ics'
import { formatDate, formatMoney } from '@/lib/format'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { Trip } from '@/lib/types'

const safe = (t: Trip) => t.destino.replace(/[^\w-]+/g, '_')

const ICONES_KPI = [Wallet, TrendingUp, CalendarDays, Ticket, Plane]
function Kpi({ rotulo, valor, sub, alerta }: { rotulo: string; valor: string; sub?: string; alerta?: boolean }) {
  const i = [...rotulo].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 5
  return <Stat rotulo={rotulo} valor={valor} sub={sub} alerta={alerta} icone={ICONES_KPI[i]} indice={i} />
}

export default function Dashboard({ trip }: { trip: Trip }) {
  const [erro, setErro] = useState('')
  const [aExportar, setAExportar] = useState('')
  const k = kpis(trip)
  const donut = gastoPorCategoria(trip)
  const porDia = gastoPorDia(trip)
  const cal = Object.entries(agruparPorData(eventosCalendario(trip)))
  const marc = marcadores(trip)
  const urgentes = documentosUrgentes(trip)
  const insights = todosInsights(trip).filter((i) => !eConflito(i))
  const docsPlaneador = documentosDoPlaneador(trip)
  const temDados = Object.keys(trip.modules).length > 0

  const exportar = async (tipo: 'powerbi' | 'zip' | 'pdf') => {
    setErro(''); setAExportar(tipo)
    try {
      if (tipo === 'powerbi') downloadBlob(await (await import('@/lib/export/powerbi')).buildPowerBiExcel(trip), `${safe(trip)}-powerbi.xlsx`)
      else if (tipo === 'zip') downloadBlob(await (await import('@/lib/export/powerbi')).buildPowerBiZip(trip), `${safe(trip)}-tabelas-csv.zip`)
      else downloadBlob(await (await import('@/lib/export/pdfFull')).buildFullPdf(trip), `${safe(trip)}-plano-completo.pdf`)
    } catch (e) { setErro(`Não foi possível exportar: ${(e as Error).message}`) } finally { setAExportar('') }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Dashboard da viagem</h2>
      {!temDados && <Card><p className="text-sm">Ainda não há dados. Gera os módulos um a um, ou usa <Link className="text-sky-700 dark:text-sky-400 underline" to="../concierge">Plano total → Planear tudo</Link>.</p></Card>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi rotulo="Orçamento" valor={k.orcamento ? formatMoney(k.orcamento, k.moeda) : '—'} sub={k.orcamento ? undefined : 'Não definido'} />
        <Kpi rotulo="Gasto previsto" valor={k.gastoPrevisto != null ? formatMoney(k.gastoPrevisto, k.moeda) : '—'}
          sub={k.comparacao.estado === 'excedido' ? `Excede em ${formatMoney(-k.comparacao.diferenca, k.moeda)}` : k.comparacao.estado === 'dentro' ? `Sobram ${formatMoney(k.comparacao.diferenca, k.moeda)}` : 'Gera o Orçamento'}
          alerta={k.comparacao.estado === 'excedido'} />
        <Kpi rotulo="Custo diário" valor={k.custoDiario != null ? formatMoney(k.custoDiario, k.moeda) : '—'} sub="para todo o grupo" />
        <Kpi rotulo="Reservas" valor={`${k.reservasFeitas} feitas`} sub={`${k.reservasPendentes} por reservar`} alerta={k.reservasPendentes > 0 && k.diasAtePartida != null && k.diasAtePartida >= 0 && k.diasAtePartida < 14} />
        <Kpi rotulo="Partida" valor={k.diasAtePartida == null ? '—' : k.diasAtePartida < 0 ? 'Em viagem/concluída' : `${k.diasAtePartida} dias`} sub={trip.dataInicio ? formatDate(trip.dataInicio) : 'Sem data'} />
      </div>
      {urgentes.length > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Documentos por tratar com prazo a menos de 30 dias: {urgentes.map((u) => u.texto).join('; ')}.
        </p>
      )}

      {insights.length > 0 && (
        <details className="rounded-2xl border border-slate-200 bg-white/70 p-3 backdrop-blur dark:border-slate-700 dark:bg-slate-800/60">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium"><Lightbulb size={16} className="text-amber-500" />Insights ({insights.length})</summary>
          <ul className="mt-2 space-y-2">{insights.slice(0, 5).map((i) => <InsightCard key={i.id} trip={trip} i={i} />)}</ul>
          {insights.length > 5 && <p className="text-xs"><Link className="text-sky-700 dark:text-sky-400 underline" to="../cerebro">Ver todos no Segundo cérebro</Link></p>}
        </details>
      )}

      {marc.length > 0 && <Section title="Mapa"><Map markers={marc} /></Section>}
      {(donut.length > 0 || porDia.length > 0) && (
        <div className="grid gap-3 lg:grid-cols-2">
          {donut.length > 0 && <Section title="Gasto previsto por categoria"><GastoDonut dados={donut} moeda={trip.moeda} /></Section>}
          {porDia.length > 0 && <Section title="Custo e deslocações por dia"><DiasBarras dados={porDia} moeda={trip.moeda} /></Section>}
        </div>
      )}

      <Section title="Calendário">
        {cal.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {cal.map(([data, evs]) => (
              <div key={data} className="text-sm"><p className="font-medium">{formatDate(data)}</p>
                <ul>{evs.map((e, i) => <li key={i}><span className="tabular-nums text-slate-500">{e.hora ?? '—'}</span> {e.titulo}{e.origem === 'reserva' && <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-900">reserva · {e.estado?.replace('_', ' ')}</span>}</li>)}</ul></div>
            ))}
          </div>
        ) : <p className="text-sm text-slate-500">Define a data de início e gera o Itinerário (ou regista reservas com data) para ver o calendário.</p>}
      </Section>

      <Section title="Reservas"><BookingsManager trip={trip} /></Section>
      <Section title="Checklist e documentos">
        {docsPlaneador.length > 0 && (
          <p className="text-sm">O Planeador indica {docsPlaneador.length} documento(s) que ainda não estão na checklist. <Button variant="secondary" onClick={() => void patchTrip(trip.id, (t) => ({ checklist: [...t.checklist, ...documentosDoPlaneador(t)] }))}>Adicionar à checklist</Button></p>
        )}
        <ChecklistManager trip={trip} />
      </Section>
      <Section title="Sugestões de bagagem"><SugestoesBagagem trip={trip} /></Section>
      <Section title="Contactos úteis"><ContactsManager trip={trip} /></Section>
      {previsaoAplicavel(trip) && <Section title="Previsão do tempo (16 dias)"><Forecast trip={trip} /></Section>}

      <Section title="Exportar">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!!aExportar} onClick={() => void exportar('powerbi')}><Upload size={16} />{aExportar === 'powerbi' ? 'A preparar…' : 'Excel para Power BI'}</Button>
          <Button variant="secondary" disabled={!!aExportar} onClick={() => void exportar('zip')}><Upload size={16} />{aExportar === 'zip' ? 'A preparar…' : 'ZIP de CSV'}</Button>
          <Button variant="secondary" disabled={!!aExportar} onClick={() => void exportar('pdf')}><Upload size={16} />{aExportar === 'pdf' ? 'A preparar…' : 'PDF completo'}</Button>
          <Button variant="secondary" onClick={() => downloadText(buildIcs({ tripId: trip.id, titulo: trip.titulo, dataInicio: trip.dataInicio, itinerario: trip.modules.itinerary?.data as ItineraryData | undefined, reservas: trip.bookings }), `${safe(trip)}-calendario.ics`, 'text/calendar;charset=utf-8')}><Upload size={16} />Calendário (.ics)</Button>
        </div>
        {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
        <p className="text-xs text-slate-500">No Power BI: Obter dados → Excel → seleciona todas as tabelas. Instruções no README.</p>
      </Section>
      <Disclaimer />
    </div>
  )
}
