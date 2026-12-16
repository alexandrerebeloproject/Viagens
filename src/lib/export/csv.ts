import type { BudgetData } from '../schemas/budget'
import type { Trip } from '../types'
import { budgetModel } from './budgetTable'

const cell = (v: string | number): string => {
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV para Excel em português: separador «;», decimais com vírgula e BOM UTF-8 (acentos corretos). */
export function buildBudgetCsv(trip: Trip, d: BudgetData): string {
  const m = budgetModel(trip, d)
  const rows: (string | number)[][] = [
    ['Categoria', 'Detalhe', `Económico (${m.moeda})`, `Intermédio (${m.moeda})`],
    ...m.linhas.map((l) => [l.categoria, l.detalhe, l.economico, l.intermedio]),
    [`Imprevistos (${m.imprevistosPct}%)`, '', m.totais.economico.imprevistos, m.totais.intermedio.imprevistos],
    ['TOTAL', '', m.totais.economico.total, m.totais.intermedio.total],
    ['Por pessoa', `${m.pessoas} pessoa(s)`, m.totais.economico.porPessoa, m.totais.intermedio.porPessoa],
    ['Por dia', `${m.dias} dia(s)`, m.totais.economico.porDia, m.totais.intermedio.porDia],
  ]
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'
}
