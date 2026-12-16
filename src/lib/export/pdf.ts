import type { BudgetData } from '../schemas/budget'
import type { Trip } from '../types'
import { budgetModel } from './budgetTable'

const eur = (v: number, moeda: string) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: moeda }).format(v).replace(/[\u00a0\u202f]/g, ' ')

/** A fonte Helvetica (WinAnsi) não tem setas nem símbolos matemáticos: troca-os por equivalentes simples. */
export const pdfSafe = (t: string): string =>
  t.replace(/→/g, '->').replace(/←/g, '<-').replace(/≈/g, '~')
    .replace(/[\u2190-\u21FF\u2200-\u22FF\u2600-\u27BF\u{1F000}-\u{1FFFF}]/gu, '')
    .replace(/[\u2028\u2029\u200B-\u200F]/g, '')
    .replace(/\uFE0F/g, '')

/** PDF com acentos (fonte Helvetica = Latin-1), tabela dos 2 cenários, barras por categoria, pressupostos e aviso. */
export async function buildBudgetPdf(trip: Trip, d: BudgetData, now = new Date()): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const raw = budgetModel(trip, d)
  const m = { ...raw, linhas: raw.linhas.map((l) => ({ ...l, categoria: pdfSafe(l.categoria), detalhe: pdfSafe(l.detalhe) })), pressupostos: raw.pressupostos.map(pdfSafe), dicasPoupanca: raw.dicasPoupanca.map(pdfSafe) }
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = 18
  doc.setFont('helvetica', 'bold').setFontSize(16).text(pdfSafe(`Orçamento: ${trip.destino}`), 14, y)
  y += 7
  doc.setFont('helvetica', 'normal').setFontSize(10)
  doc.text(pdfSafe(`${trip.titulo} · ${trip.origem} → ${trip.destino}`), 14, y); y += 5
  doc.text(`${m.periodo ? m.periodo + ' · ' : ''}${m.pessoas} pessoa(s) · ${m.dias} dia(s) · valores em ${m.moeda}`, 14, y); y += 4

  autoTable(doc, {
    startY: y + 2,
    head: [['Categoria', 'Detalhe', 'Económico', 'Intermédio']],
    body: [
      ...m.linhas.map((l) => [l.categoria, l.detalhe, eur(l.economico, m.moeda), eur(l.intermedio, m.moeda)]),
      [`Imprevistos (${m.imprevistosPct}%)`, '', eur(m.totais.economico.imprevistos, m.moeda), eur(m.totais.intermedio.imprevistos, m.moeda)],
    ],
    foot: [
      ['TOTAL', '', eur(m.totais.economico.total, m.moeda), eur(m.totais.intermedio.total, m.moeda)],
      ['Por pessoa', '', eur(m.totais.economico.porPessoa, m.moeda), eur(m.totais.intermedio.porPessoa, m.moeda)],
      ['Por dia', '', eur(m.totais.economico.porDia, m.moeda), eur(m.totais.intermedio.porDia, m.moeda)],
    ],
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [3, 105, 161] },
    footStyles: { fillColor: [226, 232, 240], textColor: 20, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 38 }, 1: { cellWidth: 80 }, 2: { halign: 'right', cellWidth: 32 }, 3: { halign: 'right', cellWidth: 32 } },
  })
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8

  // Barras horizontais: peso de cada categoria no cenário intermédio.
  const itens = [...m.linhas.map((l) => ({ n: l.categoria, v: l.intermedio })), { n: 'Imprevistos', v: m.totais.intermedio.imprevistos }].filter((x) => x.v > 0)
  const max = Math.max(1, ...itens.map((x) => x.v))
  if (y + itens.length * 6 + 10 > 280) { doc.addPage(); y = 18 }
  doc.setFont('helvetica', 'bold').setFontSize(11).text('Distribuição (cenário intermédio)', 14, y); y += 6
  doc.setFont('helvetica', 'normal').setFontSize(9)
  for (const it of itens) {
    doc.text(it.n, 14, y + 3)
    doc.setFillColor(56, 189, 248).rect(60, y, Math.max(1, (it.v / max) * 90), 4, 'F')
    doc.text(eur(it.v, m.moeda), 60 + (it.v / max) * 90 + 2, y + 3)
    y += 6
  }
  y += 4

  const bloco = (titulo: string, itens: string[]) => {
    if (!itens.length) return
    if (y > 255) { doc.addPage(); y = 18 }
    doc.setFont('helvetica', 'bold').setFontSize(11).text(titulo, 14, y); y += 5
    doc.setFont('helvetica', 'normal').setFontSize(9)
    for (const t of itens) {
      const linhas = doc.splitTextToSize(`• ${t}`, W - 28) as string[]
      if (y + linhas.length * 4.2 > 285) { doc.addPage(); y = 18 }
      doc.text(linhas, 14, y); y += linhas.length * 4.2 + 1
    }
    y += 3
  }
  bloco('Pressupostos', m.pressupostos)
  bloco('Dicas de poupança', m.dicasPoupanca)

  if (y > 270) { doc.addPage(); y = 18 }
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(100)
  doc.text(doc.splitTextToSize(`Gerado em ${now.toLocaleDateString('pt-PT')}. Valores estimados a partir de fontes públicas; confirma preços nos sites oficiais antes de reservar.`, W - 28) as string[], 14, y)
  return doc.output('blob')
}
