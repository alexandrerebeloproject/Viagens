import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarDays, CheckCircle2, Circle, Heart, Loader2, MapPin, Plane, Ticket, TrendingUp, Wallet } from 'lucide-react'
import { Stat } from '@/components/ui/Stat'
import { GerarTudoButton } from '@/components/GenerationBar'
import Forecast from '@/components/Forecast'
import { Card } from '@/components/ui/Card'
import { Section } from '@/components/Section'
import { kpis, documentosUrgentes } from '@/lib/dashboard'
import { resumoEscolhas } from '@/lib/escolhas'
import { formatDate, formatMoney } from '@/lib/format'
import { eConflito, todosInsights } from '@/lib/insights'
import { numeroDeDias } from '@/lib/prompts/itinerary'
import type { OverviewData } from '@/lib/schemas/overview'
import { estadoDosModulos, type EstadoModulo } from '@/lib/summary'
import type { Trip } from '@/lib/types'
import { useAGerar } from '@/store/generationStore'

const TXT: Record<EstadoModulo, string> = { gerado: 'Gerado', desatualizado: 'Desatualizado', por_gerar: 'Por gerar' }
const link = 'text-sky-700 dark:text-sky-400 underline'

const ICONES_FACTO = [MapPin, CalendarDays, Plane, CheckCircle2, Wallet, TrendingUp, Heart, Ticket]
function Facto({ rotulo, valor, sub }: { rotulo: string; valor: string; sub?: string }) {
  const i = [...rotulo].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 8
  return <Stat rotulo={rotulo} valor={valor} sub={sub} icone={ICONES_FACTO[i]} indice={i} />
}

/** Contagem decrescente, dia da viagem em curso, ou há quanto tempo acabou. */
export function estadoPartida(diasAte: number | null | undefined, dias: number): { valor: string; sub?: string } {
  if (diasAte == null) return { valor: '—', sub: 'Sem data de início' }
  if (diasAte === 0) return { valor: 'Hoje!', sub: 'Boa viagem' }
  if (diasAte > 0) return { valor: diasAte === 1 ? 'Amanhã' : `Faltam ${diasAte} dias`, sub: 'até à partida' }
  const dia = -diasAte + 1
  if (dia <= dias) return { valor: `Dia ${dia} de ${dias}`, sub: 'Em viagem' }
  const ha = dia - dias
  return { valor: 'Concluída', sub: ha < 31 ? `há ${ha} dia(s)` : ha < 365 ? `há ${Math.round(ha / 30)} mes(es)` : `há ${Math.round(ha / 365)} ano(s)` }
}

export default function Summary({ trip, pausaMs }: { trip: Trip; pausaMs?: number }) {
  const k = kpis(trip)
  const linhas = estadoDosModulos(trip)
  const aGerar = useAGerar(trip.id)
  const ov = trip.modules.overview?.data as OverviewData | undefined
  const esc = resumoEscolhas(trip)
  const dias = numeroDeDias(trip)
  const pessoas = trip.perfil.adultos + trip.perfil.criancas
  const urgentes = documentosUrgentes(trip)
  const insights = todosInsights(trip).filter((i) => !eConflito(i))
  const prontos = linhas.filter((l) => l.estado === 'gerado').length
  const proximos = trip.bookings.filter((b) => b.estado === 'por_reservar').length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Resumo</h2>
        {prontos < linhas.length && <GerarTudoButton trip={trip} pausaMs={pausaMs} />}
      </div>

      {trip.planoFinal && <Card><p className="text-sm">Plano final concluído: <Link className={link} to={`/em-viagem/${trip.id}`}>abrir bilhetes e reservas (Em viagem)</Link></p></Card>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Facto rotulo="Destino" valor={trip.destino} sub={`desde ${trip.origem}`} />
        <Facto rotulo="Datas" valor={trip.dataInicio ? formatDate(trip.dataInicio) : 'Por definir'} sub={`${dias} dia(s) · ${pessoas} pessoa(s)${trip.flexivel ? ' · datas flexíveis' : ''}`} />
        <Facto rotulo="Partida" {...estadoPartida(k.diasAtePartida, dias)} />
        <Facto rotulo="Módulos" valor={`${prontos}/${linhas.length} gerados`} />
      </div>

      <Section title="Estado dos módulos">
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {linhas.map((l) => {
            const ativo = aGerar.includes(l.key)
            return (
              <li key={l.key} className="flex items-center gap-2">
                {ativo ? <Loader2 size={16} className="animate-spin text-sky-700" /> : l.estado === 'gerado' ? <CheckCircle2 size={16} className="text-green-600" /> : l.estado === 'desatualizado' ? <AlertTriangle size={16} className="text-amber-600" /> : <Circle size={16} className="text-slate-400" />}
                <Link className={link} to={`/viagem/${trip.id}/${l.rota}`}>{l.label}</Link>
                <span className="text-slate-500 dark:text-slate-300">· {ativo ? 'A gerar…' : TXT[l.estado]}{l.geradoEm && !ativo ? ` (${formatDate(l.geradoEm)})` : ''}</span>
              </li>
            )
          })}
        </ul>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">«Gerar tudo» faz um módulo de cada vez, com pausa, para respeitar a quota gratuita. Também podes gerar cada aba individualmente.</p>
      </Section>

      <Section title="Dinheiro">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Facto rotulo="Orçamento" valor={k.orcamento ? formatMoney(k.orcamento, k.moeda) : '—'} sub={k.orcamento ? undefined : 'Não definido'} />
          <Facto rotulo="Gasto previsto" valor={k.gastoPrevisto != null ? formatMoney(k.gastoPrevisto, k.moeda) : '—'}
            sub={k.comparacao.estado === 'excedido' ? `Excede em ${formatMoney(-k.comparacao.diferenca, k.moeda)}` : k.comparacao.estado === 'dentro' ? `Sobram ${formatMoney(k.comparacao.diferenca, k.moeda)}` : 'Gera o Orçamento'} />
          <Facto rotulo="Minhas escolhas" valor={esc.n ? formatMoney(esc.total, trip.moeda) : '—'} sub={esc.n ? `${esc.n} escolha(s) · ${esc.nReservadas} reservada(s)` : 'Ainda sem escolhas'} />
          <Facto rotulo="Reservas" valor={`${k.reservasFeitas} feitas`} sub={`${proximos} por reservar`} />
        </div>
        <p className="mt-2 text-sm"><Link className={link} to={`/viagem/${trip.id}/escolhas`}>Minhas escolhas</Link> · <Link className={link} to={`/viagem/${trip.id}/dashboard`}>Dashboard</Link></p>
      </Section>

      {urgentes.length > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">Documentos por tratar (prazo a menos de 30 dias): {urgentes.map((u) => u.texto).join('; ')}.</p>
      )}

      {ov ? (
        <Section title="O essencial do destino">
          <ul className="space-y-1 text-sm">
            <li><strong>Melhor época:</strong> {ov.melhorEpoca.meses.join(', ')} — {ov.melhorEpoca.porque}</li>
            <li><strong>Duração recomendada:</strong> {ov.duracaoRecomendada.dias} dias</li>
            {ov.documentacao.disponivel && ov.documentacao.itens.length > 0 && <li><strong>Documentos:</strong> {ov.documentacao.itens.join(', ')}</li>}
            {ov.itinerarioResumo.length > 0 && <li><strong>Roteiro:</strong> {ov.itinerarioResumo.map((d) => `Dia ${d.dia}: ${d.titulo}`).join(' · ')}</li>}
          </ul>
        </Section>
      ) : <Card><p className="text-sm">Ainda não geraste o Planeador. Usa «Gerar tudo» ou abre <Link className={link} to={`/viagem/${trip.id}/planeador`}>Planeador</Link>.</p></Card>}

      {insights.length > 0 && (
        <Section title="Atenção">
          <ul className="list-disc space-y-1 pl-5 text-sm">{insights.slice(0, 5).map((i) => <li key={i.id}>{i.titulo}</li>)}</ul>
          <p className="mt-1 text-xs text-slate-500">Mais no <Link className={link} to={`/viagem/${trip.id}/cerebro`}>Segundo cérebro</Link>.</p>
        </Section>
      )}

      <Section title="Previsão do tempo"><Forecast trip={trip} /></Section>
    </div>
  )
}
