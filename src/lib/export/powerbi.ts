import type { Workbook } from 'exceljs'
import { CATEGORIA_LABEL, CENARIOS, parcelas } from '../budget'
import { deslocacaoTotalMin } from '../itineraryView'
import { dataDoDia } from '../itineraryView'
import type { BudgetData } from '../schemas/budget'
import type { ExperiencesData } from '../schemas/experiences'
import type { HotelsData } from '../schemas/hotels'
import type { ItineraryData } from '../schemas/itinerary'
import type { Trip } from '../types'

export type Celula = string | number | boolean | null
export interface Tabela { nome: string; colunas: string[]; linhas: Celula[][] }

const n = (v: number | undefined | null): number | null => (v == null || !Number.isFinite(v) ? null : v)

/** Modelo em estrela: `Viagem` (1 linha) liga-se a `Dias` → `Atividades`, `Hoteis`, `Custos`, `Reservas`, … por `IdViagem`. */
export function tabelasPowerBi(trip: Trip): Tabela[] {
  const pessoas = trip.perfil.adultos + trip.perfil.criancas
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  const hotels = trip.modules.hotels?.data as HotelsData | undefined
  const budget = trip.modules.budget?.data as BudgetData | undefined
  const exps = (trip.modules.experiences?.data as ExperiencesData | undefined)?.experiencias ?? []
  const catPorNome = new Map(exps.map((e) => [e.nome.trim().toLowerCase(), e.categoria]))

  const tabelas: Tabela[] = [{
    nome: 'Viagem',
    colunas: ['IdViagem', 'Titulo', 'Origem', 'Destino', 'DataInicio', 'DataFim', 'Moeda', 'OrcamentoTotal', 'Adultos', 'Criancas', 'Pessoas'],
    linhas: [[trip.id, trip.titulo, trip.origem, trip.destino, trip.dataInicio ?? null, trip.dataFim ?? null, trip.moeda, n(trip.orcamentoTotal), trip.perfil.adultos, trip.perfil.criancas, pessoas]],
  }]

  if (it?.dias.length) {
    tabelas.push({
      nome: 'Dias',
      colunas: ['IdDia', 'IdViagem', 'Numero', 'Data', 'Tema', 'Zona', 'CustoMin', 'CustoMax', 'DeslocacaoMin'],
      linhas: it.dias.map((d) => [`${trip.id}-d${d.numero}`, trip.id, d.numero, dataDoDia(trip.dataInicio, d.numero) ?? null, d.tema, d.zona, n(d.custoDia.min), n(d.custoDia.max), deslocacaoTotalMin(d)]),
    })
    const linhas: Celula[][] = []
    for (const d of it.dias) d.blocos.forEach((b, i) => linhas.push([
      `${trip.id}-d${d.numero}-b${i + 1}`, `${trip.id}-d${d.numero}`, i + 1, b.hora, b.atividade, b.local.nome, b.local.bairro ?? null, n(b.local.lat), n(b.local.lon),
      b.duracaoMin, n(b.custo?.min), n(b.custo?.max), b.reservaNecessaria, catPorNome.get(b.atividade.trim().toLowerCase()) ?? 'atracao_ou_outro',
    ]))
    if (linhas.length) tabelas.push({
      nome: 'Atividades',
      colunas: ['IdAtividade', 'IdDia', 'Ordem', 'Hora', 'Atividade', 'Local', 'Bairro', 'Lat', 'Lon', 'DuracaoMin', 'CustoMin', 'CustoMax', 'ReservaNecessaria', 'Categoria'],
      linhas,
    })
  }
  if (hotels?.hoteis.length) tabelas.push({
    nome: 'Hoteis',
    colunas: ['IdHotel', 'IdViagem', 'Nome', 'Bairro', 'Estrelas', 'PrecoNoiteMin', 'PrecoNoiteMax', 'Moeda', 'Avaliacao', 'EscalaAvaliacao', 'QualidadePreco', 'Lat', 'Lon'],
    linhas: hotels.hoteis.map((h, i) => [`${trip.id}-h${i + 1}`, trip.id, h.nome, h.localizacao.bairro ?? null, h.categoria, h.precoMedioNoite.min, h.precoMedioNoite.max, h.precoMedioNoite.moeda, n(h.avaliacao?.nota), n(h.avaliacao?.escala), h.relacaoQualidadePreco, n(h.localizacao.lat), n(h.localizacao.lon)]),
  })
  if (budget) {
    const linhas: Celula[][] = []
    for (const c of CENARIOS) for (const p of parcelas(budget, c)) linhas.push([trip.id, CATEGORIA_LABEL[p.categoria] ?? p.categoria, c, p.valor, trip.moeda])
    tabelas.push({ nome: 'Custos', colunas: ['IdViagem', 'Categoria', 'Cenario', 'Valor', 'Moeda'], linhas })
  }
  if (trip.bookings.length) tabelas.push({
    nome: 'Reservas',
    colunas: ['IdReserva', 'IdViagem', 'Tipo', 'Descricao', 'Data', 'Hora', 'Estado', 'Preco', 'Moeda', 'Referencia', 'Link'],
    linhas: trip.bookings.map((b) => [b.id, trip.id, b.tipo, b.descricao, b.data || null, b.hora ?? null, b.estado, n(b.preco), b.moeda ?? null, b.referencia ?? null, b.link ?? null]),
  })
  if (trip.checklist.length) tabelas.push({
    nome: 'Checklist',
    colunas: ['IdItem', 'IdViagem', 'Categoria', 'Texto', 'Feito', 'Prazo'],
    linhas: trip.checklist.map((c) => [c.id, trip.id, c.categoria, c.texto, c.feito, c.prazo ?? null]),
  })
  const docs = trip.checklist.filter((c) => c.categoria === 'documentos')
  if (docs.length) tabelas.push({
    nome: 'Documentos',
    colunas: ['IdItem', 'IdViagem', 'Documento', 'Prazo', 'Tratado'],
    linhas: docs.map((c) => [c.id, trip.id, c.texto, c.prazo ?? null, c.feito]),
  })
  if (trip.contactos?.length) tabelas.push({
    nome: 'Contactos',
    colunas: ['IdContacto', 'IdViagem', 'Nome', 'Telefone', 'Nota'],
    linhas: trip.contactos.map((c) => [c.id, trip.id, c.nome, c.telefone ?? null, c.nota ?? null]),
  })
  return tabelas
}

/** Excel com cada tabela numa folha, como Tabela Excel nomeada (o Power BI deteta-as em «Obter dados → Excel»). */
export async function buildPowerBiWorkbook(trip: Trip): Promise<Workbook> {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Viagens'
  for (const t of tabelasPowerBi(trip)) {
    const ws = wb.addWorksheet(t.nome)
    ws.addTable({
      name: t.nome, ref: 'A1', headerRow: true, totalsRow: false, style: { theme: 'TableStyleMedium2', showRowStripes: true },
      columns: t.colunas.map((name) => ({ name, filterButton: true })), rows: t.linhas,
    })
    ws.columns = t.colunas.map((c) => ({ width: Math.max(12, Math.min(40, c.length + 6)) }))
  }
  return wb
}

export async function buildPowerBiExcel(trip: Trip): Promise<Blob> {
  const buf = await (await buildPowerBiWorkbook(trip)).xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

const csvCell = (v: Celula): string => {
  if (v == null) return ''
  const s = String(v)
  return /[,"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const tabelaParaCsv = (t: Tabela): string => '﻿' + [t.colunas, ...t.linhas].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'

/** ZIP com um CSV por tabela (UTF-8 com BOM, separador vírgula, ponto decimal). */
export async function buildPowerBiZip(trip: Trip): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const t of tabelasPowerBi(trip)) zip.file(`${t.nome}.csv`, tabelaParaCsv(t))
  return zip.generateAsync({ type: 'blob' })
}
