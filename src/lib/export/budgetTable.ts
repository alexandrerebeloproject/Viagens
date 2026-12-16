import { CATEGORIA_LABEL, CENARIOS, imprevistos, porDia, porPessoa, subtotal, total, type Cenario } from '../budget'
import { daysBetween } from '../format'
import { numeroDeDias } from '../prompts/itinerary'
import type { BudgetData } from '../schemas/budget'
import type { Trip } from '../types'

export interface BudgetLine { categoria: string; detalhe: string; economico: number; intermedio: number }

/** Dados partilhados pelos exportadores (Excel, PDF e CSV). */
export function budgetModel(trip: Trip, d: BudgetData) {
  const pessoas = trip.perfil.adultos + trip.perfil.criancas
  const dias = numeroDeDias(trip)
  const linhas: BudgetLine[] = d.categorias.map((c) => ({
    categoria: CATEGORIA_LABEL[c.categoria] ?? c.categoria,
    detalhe: [c.base, c.economico.detalhe && `Económico: ${c.economico.detalhe}`, c.intermedio.detalhe && `Intermédio: ${c.intermedio.detalhe}`].filter(Boolean).join(' · '),
    economico: c.economico.valor,
    intermedio: c.intermedio.valor,
  }))
  const t = (c: Cenario) => ({ subtotal: subtotal(d, c), imprevistos: imprevistos(d, c), total: total(d, c), porPessoa: porPessoa(total(d, c), pessoas), porDia: porDia(total(d, c), dias) })
  const totais = { economico: t('economico'), intermedio: t('intermedio') }
  const periodo = trip.dataInicio && trip.dataFim ? `${trip.dataInicio} a ${trip.dataFim}` : daysBetween(trip.dataInicio, trip.dataFim) ? '' : `${dias} dia(s)`
  return { moeda: trip.moeda, pessoas, dias, periodo, linhas, totais, imprevistosPct: d.imprevistosPct, pressupostos: d.pressupostos, dicasPoupanca: d.dicasPoupanca, cenarios: CENARIOS }
}
export type BudgetModel = ReturnType<typeof budgetModel>
