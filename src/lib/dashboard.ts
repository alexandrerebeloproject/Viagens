import { compararOrcamento, parcelas, total, type Comparacao } from './budget'
import { daysUntil, formatMoney } from './format'
import { dataDoDia, deslocacaoTotalMin } from './itineraryView'
import { numeroDeDias } from './prompts/itinerary'
import type { BudgetData } from './schemas/budget'
import type { HotelsData } from './schemas/hotels'
import type { ItineraryData } from './schemas/itinerary'
import type { OverviewData } from './schemas/overview'
import type { Trip } from './types'
import type { MapMarker } from '@/components/MapView'

const mid = (m?: { min: number; max: number }) => (m ? (m.min + m.max) / 2 : 0)
const round = (n: number) => Math.round(n)

export interface Kpis {
  orcamento?: number
  gastoPrevisto?: number
  custoDiario?: number
  comparacao: Comparacao
  reservasFeitas: number
  reservasPendentes: number
  diasAtePartida?: number
  moeda: string
}

export function kpis(trip: Trip, agora = new Date()): Kpis {
  const budget = trip.modules.budget?.data as BudgetData | undefined
  const itin = trip.modules.itinerary?.data as ItineraryData | undefined
  const dias = numeroDeDias(trip)
  const gasto = budget ? total(budget, 'intermedio') : itin ? round(itin.dias.reduce((s, d) => s + mid(d.custoDia), 0) * (trip.perfil.adultos + trip.perfil.criancas)) : undefined
  return {
    orcamento: trip.orcamentoTotal,
    gastoPrevisto: gasto,
    custoDiario: gasto != null ? round(gasto / Math.max(1, dias)) : undefined,
    comparacao: compararOrcamento(gasto ?? 0, gasto != null ? trip.orcamentoTotal : undefined),
    reservasFeitas: trip.bookings.filter((b) => b.estado === 'reservado' || b.estado === 'pago').length,
    reservasPendentes: trip.bookings.filter((b) => b.estado === 'por_reservar').length,
    diasAtePartida: daysUntil(trip.dataInicio, agora),
    moeda: trip.moeda,
  }
}

export function legendaGasto({ gastoPrevisto, comparacao, moeda }: Kpis): string {
  if (gastoPrevisto == null) return 'Gera o Orçamento'
  if (comparacao.estado === 'excedido') return `Excede em ${formatMoney(-comparacao.diferenca, moeda)}`
  if (comparacao.estado === 'dentro') return `Sobram ${formatMoney(comparacao.diferenca, moeda)}`
  return 'Sem orçamento definido'
}

export function gastoPorCategoria(trip: Trip): { nome: string; valor: number }[] {
  const b = trip.modules.budget?.data as BudgetData | undefined
  return b ? parcelas(b, 'intermedio').filter((p) => p.valor > 0).map((p) => ({ nome: p.categoria, valor: p.valor })) : []
}

export function gastoPorDia(trip: Trip): { dia: string; custo: number; deslocacaoMin: number }[] {
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  return (it?.dias ?? []).map((d) => ({ dia: `Dia ${d.numero}`, custo: round(mid(d.custoDia)), deslocacaoMin: deslocacaoTotalMin(d) }))
}

export interface EventoCalendario { data: string; hora?: string; titulo: string; origem: 'itinerario' | 'reserva'; estado?: string }

/** Eventos agrupáveis por data: blocos do itinerário (se houver data de início) e reservas com data. */
export function eventosCalendario(trip: Trip): EventoCalendario[] {
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  const out: EventoCalendario[] = []
  for (const d of it?.dias ?? []) {
    const data = dataDoDia(trip.dataInicio, d.numero)
    if (!data) continue
    for (const b of d.blocos) out.push({ data, hora: b.hora, titulo: b.atividade, origem: 'itinerario' })
  }
  for (const r of trip.bookings) if (/^\d{4}-\d{2}-\d{2}$/.test(r.data) && r.estado !== 'cancelado') out.push({ data: r.data, hora: r.hora, titulo: r.descricao, origem: 'reserva', estado: r.estado })
  return out.sort((a, b) => (a.data + (a.hora ?? '99:99')).localeCompare(b.data + (b.hora ?? '99:99')))
}

export const agruparPorData = (ev: EventoCalendario[]): Record<string, EventoCalendario[]> =>
  ev.reduce<Record<string, EventoCalendario[]>>((acc, e) => { (acc[e.data] ??= []).push(e); return acc }, {})

/** Marcadores por camada: hotéis, atrações do Planeador e locais do itinerário (sem repetir nomes). */
export function marcadores(trip: Trip): MapMarker[] {
  const hotels = trip.modules.hotels?.data as HotelsData | undefined
  const ov = trip.modules.overview?.data as OverviewData | undefined
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  const vistos = new Set<string>()
  const out: MapMarker[] = []
  const add = (m: MapMarker) => { const k = m.label.trim().toLowerCase(); if (vistos.has(k)) return; vistos.add(k); out.push(m) }
  for (const h of hotels?.hoteis ?? []) if (h.localizacao.lat != null && h.localizacao.lon != null) add({ id: `h-${h.nome}`, lat: h.localizacao.lat, lon: h.localizacao.lon, label: h.nome, kind: 'hotel' })
  for (const a of ov?.extras?.atracoes ?? []) add({ id: `a-${a.nome}`, lat: a.lat, lon: a.lon, label: a.nome, kind: 'atracao' })
  for (const d of it?.dias ?? []) for (const b of d.blocos) if (b.local.lat != null && b.local.lon != null) add({ id: `i-${b.atividade}`, lat: b.local.lat, lon: b.local.lon, label: b.atividade, kind: 'atracao' })
  return out
}

/** Dias (ISO) em que a previsão real se aplica: só se a viagem terminar depois de hoje e começar nos próximos 16 dias. */
export function previsaoAplicavel(trip: Trip, agora = new Date()): boolean {
  const d = daysUntil(trip.dataInicio, agora)
  const fim = daysUntil(trip.dataFim ?? trip.dataInicio, agora)
  return d != null && fim != null && d <= 15 && fim >= 0
}

/** Documentos pendentes com prazo a menos de `dias` dias (ou já ultrapassado). */
export function documentosUrgentes(trip: Trip, dias = 30, agora = new Date()) {
  return trip.checklist.filter((c) => c.categoria === 'documentos' && !c.feito && c.prazo && (daysUntil(c.prazo, agora) ?? Infinity) < dias)
}
