import { describe, expect, it } from 'vitest'
import { buildBudgetCsv } from './csv'
import { buildBudgetWorkbook } from './excel'
import { buildBudgetPdf, pdfSafe } from './pdf'
import { createTripObject, defaultProfile } from '../db'
import { budgetRoma } from '@/test/fixtures/roma'

const trip = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-05' })

describe('exportações do orçamento', () => {
  it('CSV: BOM, separador ;, decimais com vírgula e escape de aspas', () => {
    const csv = buildBudgetCsv(trip, { ...budgetRoma, categorias: [{ ...budgetRoma.categorias[0], base: 'diz "olá"; ok', economico: { valor: 10.5, detalhe: 'x' } }, ...budgetRoma.categorias.slice(1)] })
    expect(csv.startsWith('﻿Categoria;Detalhe;Económico (EUR);Intermédio (EUR)')).toBe(true)
    expect(csv).toContain('"diz ""olá""; ok')
    expect(csv).toContain(';10,5;')
    expect(csv).toContain('TOTAL;;')
    expect(csv.split('\r\n').filter(Boolean)).toHaveLength(1 + 7 + 4)
  })

  it('Excel: fórmulas SUM reais, resultados em cache e duas folhas', async () => {
    const wb = await buildBudgetWorkbook(trip, budgetRoma)
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Orçamento', 'Pressupostos'])
    const ws = wb.getWorksheet('Orçamento')!
    const rows = ws.getSheetValues() as unknown[][]
    const header = ws.getRow(4)
    expect([1, 2, 3, 4].map((c) => header.getCell(c).value)).toEqual(['Categoria', 'Detalhe', 'Económico', 'Intermédio'])
    const subRow = ws.getRow(5 + 7)
    expect(subRow.getCell(1).value).toBe('Subtotal')
    expect(subRow.getCell(3).value).toEqual({ formula: 'SUM(C5:C11)', result: 750 })
    expect(subRow.getCell(4).value).toEqual({ formula: 'SUM(D5:D11)', result: 1560 })
    expect(ws.getRow(13).getCell(3).value).toEqual({ formula: 'ROUND(C12*10/100,2)', result: 75 })
    expect(ws.getRow(14).getCell(3).value).toEqual({ formula: 'C12+C13', result: 825 })
    expect(rows.length).toBeGreaterThan(10)
    expect(ws.getRow(5).getCell(3).value).toBe(200)
    expect(header.font?.bold).toBe(true)
    // Recarrega o ficheiro real e confirma que as fórmulas sobrevivem à gravação.
    const { default: ExcelJS } = await import('exceljs')
    const lido = new ExcelJS.Workbook()
    await lido.xlsx.load((await wb.xlsx.writeBuffer()) as ArrayBuffer)
    const f = lido.getWorksheet('Orçamento')!.getRow(12).getCell(3).value as { formula: string }
    expect(f.formula).toBe('SUM(C5:C11)')
  })

  it('pdfSafe troca setas e remove símbolos que a fonte não tem', () => {
    expect(pdfSafe('Lisboa → Roma ≈ 5 €')).toBe('Lisboa -> Roma ~ 5 €')
    expect(pdfSafe('Café ☀ à noite 🍝')).toBe('Café  à noite ')
  })

  it('PDF: gera um ficheiro PDF válido', async () => {
    const blob = await buildBudgetPdf(trip, budgetRoma, new Date('2026-01-01'))
    expect(blob.type).toBe('application/pdf')
    expect(blob.size).toBeGreaterThan(2000)
    const head = new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 5))
    expect(head).toBe('%PDF-')
  })
})
