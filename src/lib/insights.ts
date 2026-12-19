import { mesmaCoisa, norm } from './nomes'
import { reservadaPorEscolha } from './escolhas'
import { total } from './budget'
import { documentosUrgentes } from './dashboard'
import { daysUntil, formatDate } from './format'
import { eVoo } from './export/ics'
import { MAX_DESLOCACAO_DIA_MIN, deslocacaoTotalMin, diaSobrecarregado, encontrarConflitos } from './itineraryView'
import type { BrainData, Pagina, TipoInsight } from './schemas/brain'
import type { BudgetData } from './schemas/budget'
import type { ItineraryData } from './schemas/itinerary'
import type { OverviewData } from './schemas/overview'
import type { Trip } from './types'

export type Severidade = 'alta' | 'media' | 'info'
export interface Insight {
  id: string
  origem: 'regra' | 'llm'
  tipo: TipoInsight
  severidade: Severidade
  titulo: string
  texto: string
  acaoSugerida?: string
  pagina: Pagina
  /** Dia do itinerário a que se refere (para abrir diretamente o dia certo). */
  dia?: number
}

/** Há uma reserva (não cancelada) cuja descrição menciona a atividade (ou vice-versa)? */
const temReserva = (trip: Trip, nome: string) => {
  return trip.bookings.some((b) => b.estado !== 'cancelado' && mesmaCoisa(b.descricao, nome)) || reservadaPorEscolha(trip, nome)
}

/** Deteções determinísticas (não gastam quota): dias cheios, conflitos, orçamento, reservas e documentos. */
export function detetarInsights(trip: Trip, agora = new Date()): Insight[] {
  const out: Insight[] = []
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  const budget = trip.modules.budget?.data as BudgetData | undefined
  const ov = trip.modules.overview?.data as OverviewData | undefined

  for (const d of it?.dias ?? []) {
    if (diaSobrecarregado(d)) out.push({ id: `regra:sobrecarga:${d.numero}`, origem: 'regra', tipo: 'conflito', severidade: 'media', pagina: 'itinerario', dia: d.numero, titulo: `Dia ${d.numero} com muitas deslocações`, texto: `Passas ${deslocacaoTotalMin(d)} min em deslocações (limite recomendado: ${MAX_DESLOCACAO_DIA_MIN} min).`, acaoSugerida: 'Agrupa as atividades por zona ou passa algumas para outro dia.' })
    for (const c of encontrarConflitos(d)) out.push({ id: `regra:conflito:${d.numero}:${c.mensagem}`, origem: 'regra', tipo: 'conflito', severidade: c.atrasoMin !== undefined && c.atrasoMin <= 15 ? 'media' : 'alta', pagina: 'itinerario', dia: d.numero, titulo: `Conflito no dia ${d.numero}`, texto: c.mensagem, acaoSugerida: 'Ajusta a hora ou remove uma das atividades.' })
  }

  if (budget && trip.orcamentoTotal) {
    const eco = total(budget, 'economico')
    const inter = total(budget, 'intermedio')
    if (inter > trip.orcamentoTotal) {
      const alta = eco > trip.orcamentoTotal
      out.push({
        id: 'regra:orcamento', origem: 'regra', tipo: 'poupanca', severidade: alta ? 'alta' : 'media', pagina: 'orcamento',
        titulo: alta ? 'Nem o cenário económico cabe no orçamento' : 'O cenário intermédio excede o orçamento',
        texto: `Intermédio: ${Math.round(inter)} ${trip.moeda}; económico: ${Math.round(eco)} ${trip.moeda}; orçamento: ${trip.orcamentoTotal} ${trip.moeda}.`,
        acaoSugerida: budget.sugestoesCorte[0] ? `${budget.sugestoesCorte[0].onde}: ${budget.sugestoesCorte[0].como}` : 'Revê hotéis e voos, que pesam mais.',
      })
    }
  }

  const porReservar: string[] = []
  const juntar = (nome: string) => { if (!temReserva(trip, nome) && !porReservar.some((x) => mesmaCoisa(x, nome))) porReservar.push(nome) }
  for (const d of it?.dias ?? []) for (const b of d.blocos) if (b.reservaNecessaria) juntar(b.atividade)
  for (const a of ov?.atracoesImperdiveis ?? []) if (a.reservarAntecipado) juntar(a.nome)
  for (const nome of porReservar) out.push({ id: `regra:reservar:${norm(nome)}`, origem: 'regra', tipo: 'decisao', severidade: 'media', pagina: 'concierge', titulo: `Reservar: ${nome}`, texto: 'Precisa de reserva antecipada e ainda não há nenhuma registada no Dashboard.', acaoSugerida: 'Regista a reserva no Dashboard quando a fizeres.' })

  const dias = daysUntil(trip.dataInicio, agora)
  const pendentes = trip.bookings.filter((b) => b.estado === 'por_reservar')
  if (pendentes.length && dias != null && dias >= 0 && dias < 14) out.push({ id: 'regra:reservas_pendentes', origem: 'regra', tipo: 'decisao', severidade: 'alta', pagina: 'geral', titulo: `${pendentes.length} reserva(s) por fazer a ${dias} dia(s) da partida`, texto: pendentes.map((p) => p.descricao).join('; '), acaoSugerida: 'Reserva já ou procura alternativas sem reserva.' })

  for (const i of trip.planoFinal?.itens ?? []) {
    const c = i.cancelarAte ? daysUntil(i.cancelarAte, agora) : undefined
    if (c != null && c >= 0 && c <= 7) out.push({ id: `regra:cancelar:${i.id}:${i.cancelarAte}`, origem: 'regra', tipo: 'decisao', severidade: c <= 2 ? 'alta' : 'media', pagina: 'geral', titulo: `Cancelamento grátis acaba ${c === 0 ? 'hoje' : `em ${c} dia(s)`}: ${i.titulo}`, texto: `Último dia para cancelar sem custos: ${formatDate(i.cancelarAte!)}.`, acaoSugerida: 'Confirma se manténs esta reserva antes do prazo.' })
    const v = i.data && eVoo(i.titulo, i.categoria) ? daysUntil(i.data, agora) : undefined
    if (v != null && v >= 0 && v <= 2) out.push({ id: `regra:checkin:${i.id}:${i.data}`, origem: 'regra', tipo: 'decisao', severidade: 'media', pagina: 'geral', titulo: `Check-in online: ${i.titulo}`, texto: `O voo é ${v === 0 ? 'hoje' : `daqui a ${v} dia(s)`}. O check-in online costuma abrir 24 a 48 h antes.`, acaoSugerida: 'Faz o check-in no site da companhia e guarda o cartão de embarque em «Em viagem».' })
  }

  for (const d of documentosUrgentes(trip, 30, agora)) out.push({ id: `regra:documento:${d.id}`, origem: 'regra', tipo: 'decisao', severidade: 'alta', pagina: 'concierge', titulo: `Documento por tratar: ${d.texto}`, texto: `Prazo: ${d.prazo}.`, acaoSugerida: 'Trata disto quanto antes e marca como feito na checklist.' })
  return out
}

/** Insights do LLM (módulo `brain`) normalizados. */
export function insightsDoLlm(trip: Trip): Insight[] {
  const b = trip.modules.brain?.data as BrainData | undefined
  return (b?.insights ?? []).map((i): Insight => ({
    id: `llm:${i.tipo}:${i.titulo}`, origem: 'llm', tipo: i.tipo, severidade: i.tipo === 'conflito' ? 'alta' : i.tipo === 'armadilha' ? 'media' : 'info',
    titulo: i.titulo, texto: i.texto, acaoSugerida: i.acaoSugerida, pagina: i.pagina,
  }))
}

const PESO: Record<Severidade, number> = { alta: 0, media: 1, info: 2 }

/** Regras + LLM, sem os ignorados, mais graves primeiro; `pagina` filtra para uma página. */
export function todosInsights(trip: Trip, opts: { pagina?: Pagina; agora?: Date; incluirDispensados?: boolean } = {}): Insight[] {
  const dispensados = new Set(opts.incluirDispensados ? [] : trip.insightsDispensados ?? [])
  return [...detetarInsights(trip, opts.agora), ...insightsDoLlm(trip)]
    .filter((i) => !dispensados.has(i.id) && (!opts.pagina || i.pagina === opts.pagina))
    .sort((a, b) => PESO[a.severidade] - PESO[b.severidade])
}

/** Rota da página (segmento do URL) → página de insights. */
export const PAGINA_POR_ROTA: Record<string, Pagina> = {
  planeador: 'planeador', itinerario: 'itinerario', hoteis: 'hoteis', transportes: 'transportes', orcamento: 'orcamento', experiencias: 'experiencias', concierge: 'concierge',
}

const ROTA_POR_PAGINA: Record<Pagina, string> = {
  planeador: 'planeador', itinerario: 'itinerario', hoteis: 'hoteis', transportes: 'transportes', orcamento: 'orcamento',
  experiencias: 'experiencias', concierge: 'concierge', geral: 'dashboard',
}

/** Caminho (relativo à viagem) da página onde o insight se resolve; abre o dia certo no itinerário. */
export function caminhoDeResolucao(i: Pick<Insight, 'pagina' | 'dia'>): string {
  const base = ROTA_POR_PAGINA[i.pagina]
  return i.pagina === 'itinerario' && i.dia ? `${base}?dia=${i.dia}` : base
}

export const eConflito = (i: Insight) => i.tipo === 'conflito'

export { mesmaCoisa }
