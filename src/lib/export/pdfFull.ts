import { CATEGORIA_LABEL, CENARIOS, CENARIO_LABEL } from '../budget'
import { formatHora } from '../itineraryView'
import { MODO_LABEL } from '../transportView'
import { budgetModel } from './budgetTable'
import { pdfSafe } from './pdf'
import type { BudgetData } from '../schemas/budget'
import type { ConciergeData } from '../schemas/concierge'
import type { HotelsData } from '../schemas/hotels'
import type { ItineraryData } from '../schemas/itinerary'
import type { OverviewData } from '../schemas/overview'
import type { TransportData } from '../schemas/transport'
import type { Trip } from '../types'

const eur = (v: number, moeda: string) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: moeda, maximumFractionDigits: 0 }).format(v).replace(/[\u00a0\u202f]/g, ' ')
const faixa = (m: { min: number; max: number; moeda: string } | undefined) => (m ? (m.min === m.max ? eur(m.min, m.moeda) : `${eur(m.min, m.moeda)} - ${eur(m.max, m.moeda)}`) : '-')

/** PDF completo da viagem, só com os módulos que existem (documento de consulta, também offline). */
export async function buildFullPdf(trip: Trip, now = new Date()): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = 18
  const livre = (h: number) => { if (y + h > 282) { doc.addPage(); y = 18 } }
  const titulo = (t: string) => { livre(14); doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(3, 105, 161).text(pdfSafe(t), 14, y); doc.setTextColor(20); y += 7 }
  const texto = (t: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(9.5)
    const ls = doc.splitTextToSize(pdfSafe(t), W - 28) as string[]
    livre(ls.length * 4.4 + 1); doc.text(ls, 14, y); y += ls.length * 4.4 + 1
  }
  const tabela = (head: string[], body: string[][]) => {
    if (!body.length) return
    autoTable(doc, { startY: y, head: [head.map(pdfSafe)], body: body.map((r) => r.map(pdfSafe)), styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.8 }, headStyles: { fillColor: [3, 105, 161] }, margin: { left: 14, right: 14 } })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
  }

  doc.setFont('helvetica', 'bold').setFontSize(20).text(pdfSafe(trip.titulo), 14, y); y += 8
  texto(`${trip.origem} -> ${trip.destino}${trip.dataInicio ? ` · ${trip.dataInicio} a ${trip.dataFim ?? '?'}` : ''} · ${trip.perfil.adultos + trip.perfil.criancas} pessoa(s)${trip.orcamentoTotal ? ` · orçamento ${eur(trip.orcamentoTotal, trip.moeda)}` : ''}`)
  y += 3

  const ov = trip.modules.overview?.data as OverviewData | undefined
  if (ov) {
    titulo('Planeador')
    texto(`Melhor época: ${ov.melhorEpoca.meses.join(', ')}. ${ov.melhorEpoca.porque}`)
    texto(`Duração recomendada: ${ov.duracaoRecomendada.dias} dias. ${ov.duracaoRecomendada.justificacao}`)
    tabela(['Atração', 'Tempo', 'Preço'], ov.atracoesImperdiveis.map((a) => [a.nome, a.tempoVisita, a.preco ? faixa(a.preco) : '-']))
    if (ov.documentacao.itens.length) texto(`Documentos: ${ov.documentacao.itens.join('; ')}`)
  }
  const hotels = trip.modules.hotels?.data as HotelsData | undefined
  if (hotels) { titulo('Hotéis'); tabela(['Hotel', 'Bairro', 'Estrelas', 'Preço/noite', 'Avaliação'], hotels.hoteis.map((h) => [h.nome, h.localizacao.bairro ?? '-', String(h.categoria || '-'), faixa(h.precoMedioNoite), h.avaliacao ? `${h.avaliacao.nota}/${h.avaliacao.escala}` : '-'])) }
  const tr = trip.modules.transport?.data as TransportData | undefined
  if (tr) { titulo('Transportes'); tabela(['Modo', 'Âmbito', 'Preço', 'Tempo'], tr.opcoes.filter((o) => o.disponivel).map((o) => [MODO_LABEL[o.modo], o.ambito === 'chegada' ? 'Chegada' : 'No destino', o.precoMedio ? faixa(o.precoMedio) : '-', o.tempo])) }
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  if (it) {
    titulo('Itinerário')
    for (const d of it.dias) {
      texto(`Dia ${d.numero}: ${d.tema} (${d.zona}) - ${faixa(d.custoDia)}`, true)
      tabela(['Hora', 'Atividade', 'Duração', 'Deslocação'], d.blocos.map((b) => [b.hora, b.atividade + (b.reservaNecessaria ? ' (reservar)' : ''), formatHora(b.duracaoMin), b.deslocacaoAnterior.minutos ? `${b.deslocacaoAnterior.minutos} min ${b.deslocacaoAnterior.modo}` : '-']))
    }
  }
  const budget = trip.modules.budget?.data as BudgetData | undefined
  if (budget) {
    titulo('Orçamento')
    const m = budgetModel(trip, budget)
    tabela(['Categoria', ...CENARIOS.map((c) => CENARIO_LABEL[c])], [
      ...m.linhas.map((l) => [l.categoria, eur(l.economico, m.moeda), eur(l.intermedio, m.moeda)]),
      [`${CATEGORIA_LABEL.imprevistos} (${m.imprevistosPct}%)`, eur(m.totais.economico.imprevistos, m.moeda), eur(m.totais.intermedio.imprevistos, m.moeda)],
      ['TOTAL', eur(m.totais.economico.total, m.moeda), eur(m.totais.intermedio.total, m.moeda)],
    ])
  }
  if (trip.bookings.length) { titulo('Reservas'); tabela(['Data', 'Tipo', 'Descrição', 'Estado', 'Referência'], trip.bookings.map((b) => [b.data || '-', b.tipo, b.descricao, b.estado.replace('_', ' '), b.referencia ?? '-'])) }
  if (trip.checklist.length) { titulo('Checklist'); tabela(['', 'Categoria', 'Item', 'Prazo'], trip.checklist.map((c) => [c.feito ? '[x]' : '[ ]', c.categoria, c.texto, c.prazo ?? ''])) }
  if (trip.contactos?.length) { titulo('Contactos úteis'); tabela(['Nome', 'Telefone', 'Nota'], trip.contactos.map((c) => [c.nome, c.telefone ?? '-', c.nota ?? ''])) }
  const co = trip.modules.concierge?.data as ConciergeData | undefined
  if (co?.planosAlternativos.length) {
    titulo('Planos alternativos')
    for (const p of co.planosAlternativos) { texto(p.cenario, true); texto(p.oQueFazer.map((x) => `- ${x}`).join('\n')); if (p.direitos) texto(`Direitos: ${p.direitos}`) }
  }
  if (co?.riscos.length) { titulo('Riscos'); tabela(['Risco', 'Prob.', 'Impacto', 'Mitigação'], co.riscos.map((r) => [r.risco, r.probabilidade, r.impacto, r.mitigacao])) }

  livre(12)
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(100)
  doc.text(doc.splitTextToSize(pdfSafe(`Gerado em ${now.toLocaleDateString('pt-PT')}. Valores estimados a partir de fontes públicas; confirma preços, horários e documentos nos sites oficiais.`), W - 28) as string[], 14, y)
  return doc.output('blob')
}
