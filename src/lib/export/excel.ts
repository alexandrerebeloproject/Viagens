import type { Workbook } from 'exceljs'
import type { BudgetData } from '../schemas/budget'
import type { Trip } from '../types'
import { budgetModel } from './budgetTable'

const fmt = (moeda: string) => `#,##0.00 "${moeda === 'EUR' ? '€' : moeda}"`

/** Folhas «Orçamento» (fórmulas reais) e «Pressupostos». */
export async function buildBudgetWorkbook(trip: Trip, d: BudgetData): Promise<Workbook> {
  const { default: ExcelJS } = await import('exceljs')
  const m = budgetModel(trip, d)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Viagens'
  const ws = wb.addWorksheet('Orçamento')
  ws.columns = [{ width: 26 }, { width: 70 }, { width: 18 }, { width: 18 }]
  ws.addRow([`${trip.titulo} — ${trip.origem} → ${trip.destino}`]).font = { bold: true, size: 14 }
  ws.addRow([`${m.periodo ? m.periodo + ' · ' : ''}${m.pessoas} pessoa(s) · valores estimados em ${m.moeda}`])
  ws.addRow([])
  const head = ws.addRow(['Categoria', 'Detalhe', 'Económico', 'Intermédio'])
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0369A1' } } })
  const first = head.number + 1
  for (const l of m.linhas) {
    const r = ws.addRow([l.categoria, l.detalhe, l.economico, l.intermedio])
    r.getCell(2).alignment = { wrapText: true, vertical: 'top' }
  }
  const last = first + m.linhas.length - 1
  const sub = ws.addRow(['Subtotal', '', null, null])
  const imp = ws.addRow([`Imprevistos`, `${m.imprevistosPct}% do subtotal`, null, null])
  const tot = ws.addRow(['TOTAL', '', null, null])
  const pp = ws.addRow(['Por pessoa', `${m.pessoas} pessoa(s)`, null, null])
  const pd = ws.addRow(['Por dia', `${m.dias} dia(s)`, null, null])
  for (const [col, key] of [['C', 'economico'], ['D', 'intermedio']] as const) {
    const t = m.totais[key]
    sub.getCell(col).value = { formula: `SUM(${col}${first}:${col}${last})`, result: t.subtotal }
    imp.getCell(col).value = { formula: `ROUND(${col}${sub.number}*${m.imprevistosPct}/100,2)`, result: t.imprevistos }
    tot.getCell(col).value = { formula: `${col}${sub.number}+${col}${imp.number}`, result: t.total }
    pp.getCell(col).value = { formula: `ROUND(${col}${tot.number}/${Math.max(1, m.pessoas)},2)`, result: t.porPessoa }
    pd.getCell(col).value = { formula: `ROUND(${col}${tot.number}/${Math.max(1, m.dias)},2)`, result: t.porDia }
  }
  tot.font = { bold: true }
  tot.eachCell((c) => { c.border = { top: { style: 'medium' } } })
  for (let n = first; n <= pd.number; n++) for (const col of [3, 4]) ws.getRow(n).getCell(col).numFmt = fmt(m.moeda)

  const wp = wb.addWorksheet('Pressupostos')
  wp.columns = [{ width: 110 }]
  wp.addRow(['Pressupostos']).font = { bold: true }
  for (const p of m.pressupostos) wp.addRow([p]).getCell(1).alignment = { wrapText: true }
  wp.addRow([])
  wp.addRow(['Dicas de poupança']).font = { bold: true }
  for (const p of m.dicasPoupanca) wp.addRow([p]).getCell(1).alignment = { wrapText: true }
  wp.addRow([])
  wp.addRow(['Valores estimados a partir de fontes públicas; confirma preços nos sites oficiais antes de reservar.']).font = { italic: true }
  return wb
}

export async function buildBudgetExcel(trip: Trip, d: BudgetData): Promise<Blob> {
  const wb = await buildBudgetWorkbook(trip, d)
  const buf = await wb.xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
