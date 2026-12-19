import { midMoney } from './money'
import { mesmaCoisa } from './nomes'
import type { Hotel } from './schemas/hotels'
import type { Trip } from './types'

export type HotelSort = 'preco' | 'avaliacao' | 'qualidadePreco' | 'categoria' | 'distancia'

/** Preço por noite usado nas contas: o que o utilizador viu no site, se o indicou; senão o ponto médio da estimativa. */
export type PrecoDe = (h: Hotel) => number | undefined

export const nota10 = (h: Hotel) => (h.avaliacao ? (h.avaliacao.nota / (h.avaliacao.escala || 10)) * 10 : -1)
const precoEstimado: PrecoDe = (h) => midMoney(h.precoMedioNoite)
const distanciaMedia = (h: Hotel) => (h.distanciaAtracoes.length ? h.distanciaAtracoes.reduce((s, d) => s + d.minutosAPe, 0) / h.distanciaAtracoes.length : Infinity)

export function sortHotels(hoteis: Hotel[], by: HotelSort, precoDe: PrecoDe = precoEstimado): Hotel[] {
  const copy = [...hoteis]
  const p = (h: Hotel) => precoDe(h) ?? Infinity
  switch (by) {
    case 'preco': return copy.sort((a, b) => p(a) - p(b))
    case 'avaliacao': return copy.sort((a, b) => nota10(b) - nota10(a))
    case 'qualidadePreco': return copy.sort((a, b) => b.relacaoQualidadePreco - a.relacaoQualidadePreco)
    case 'categoria': return copy.sort((a, b) => b.categoria - a.categoria)
    case 'distancia': return copy.sort((a, b) => distanciaMedia(a) - distanciaMedia(b))
  }
}

export function filterByMaxPrice(hoteis: Hotel[], max?: number): Hotel[] {
  return max == null || Number.isNaN(max) ? hoteis : hoteis.filter((h) => (precoEstimado(h) ?? Infinity) <= max)
}

export interface HotelFiltros {
  min?: number
  max?: number
  /** Estrelas mínimas (0 = qualquer). */
  estrelas?: number
  /** Nota mínima na escala de 10. */
  notaMin?: number
  bairro?: string
  tipo?: string
  pequenoAlmoco?: boolean
  cancelamentoGratis?: boolean
  /** Preferências de localização (ex.: «Perto do aeroporto»); todas têm de se cumprir. */
  perto?: string[]
}

/** Opções de localização do painel de filtros (as mesmas das Preferências de pesquisa). */
export const PERTO_OPCOES = ['Perto do centro histórico', 'Perto da estação de comboio', 'Perto do aeroporto', 'Perto do metro', 'Perto da praia', 'Zona tranquila', 'Zona com vida noturna', 'Com estacionamento'] as const

const PADROES: Record<string, RegExp> = {
  'Perto do centro histórico': /centro|hist[óo]ric|old town|baixa|cidade velha|catedral|\bsé\s/i,
  'Perto da estação de comboio': /esta[çc][ãa]o|comboio|ferrovi|train|railway/i,
  'Perto do aeroporto': /aeroporto|airport/i,
  'Perto do metro': /\bmetro\b|subway|underground/i,
  'Perto da praia': /praia|beach|mar\b|oceano/i,
  'Zona tranquila': /tranquil|sosseg|calm|sil[êe]nci|rural|quint/i,
  'Zona com vida noturna': /vida noturna|noturn|bares|nightlife|animad/i,
  'Com estacionamento': /estacionamento|parking|garagem|\bparque de estacionamento/i,
}

/** O hotel cumpre a preferência? Procura nos dados do hotel (morada, transportes, vantagens, distâncias…). Preferências desconhecidas não excluem. */
export function cumprePerto(h: Hotel, pref: string): boolean {
  if (pref === 'Perto do centro histórico' && h.distanciaAtracoes.some((d) => d.minutosAPe <= 20)) return true
  const re = PADROES[pref]
  if (!re) return true
  const texto = [h.localizacao.bairro, h.localizacao.morada, h.acessoTransportes, ...h.vantagens, ...h.perfilIdeal, ...h.distanciaAtracoes.filter((d) => d.minutosAPe <= 20).map((d) => d.atracao)].filter(Boolean).join(' · ')
  return re.test(texto)
}

export const bairroDe = (h: Hotel) => h.localizacao.bairro?.trim() || undefined
export const tipoDe = (h: Hotel) => h.tipo?.trim().toLowerCase() || undefined

export function filtrarHoteis(hoteis: Hotel[], f: HotelFiltros, precoDe: PrecoDe = precoEstimado): Hotel[] {
  return hoteis.filter((h) => {
    const p = precoDe(h)
    if (f.min != null && (p == null || p < f.min)) return false
    if (f.max != null && (p == null || p > f.max)) return false
    if (f.estrelas && h.categoria < f.estrelas) return false
    if (f.notaMin && nota10(h) < f.notaMin) return false
    if (f.bairro && bairroDe(h) !== f.bairro) return false
    if (f.tipo && tipoDe(h) !== f.tipo) return false
    if (f.pequenoAlmoco && !h.pequenoAlmoco) return false
    if (f.cancelamentoGratis && !h.cancelamentoGratis) return false
    if (f.perto?.length && !f.perto.every((p) => cumprePerto(h, p))) return false
    return true
  })
}

/** Procura o hotel de um ranking pelo nome (tolerante a maiúsculas e espaços). */
export function findHotel(hoteis: Hotel[], nome: string): Hotel | undefined {
  const n = nome.trim().toLowerCase()
  return hoteis.find((h) => h.nome.trim().toLowerCase() === n) ?? hoteis.find((h) => h.nome.toLowerCase().includes(n) || n.includes(h.nome.toLowerCase()))
}

/** Classificação verbal ao estilo dos sites de reservas (escala de 10). */
export function rotuloNota(n10: number): string {
  if (n10 >= 9) return 'Excelente'
  if (n10 >= 8.5) return 'Fantástico'
  if (n10 >= 8) return 'Muito bom'
  if (n10 >= 7) return 'Bom'
  if (n10 >= 6) return 'Agradável'
  return 'Razoável'
}

/** Preço visto pelo utilizador para este hotel, se o indicou. */
export function precoVisto(trip: Trip, nome: string): number | undefined {
  const k = Object.keys(trip.precosVistos ?? {}).find((n) => mesmaCoisa(n, nome))
  return k ? trip.precosVistos![k].valor : undefined
}

export const precoDeTrip = (trip: Trip): PrecoDe => (h) => precoVisto(trip, h.nome) ?? precoEstimado(h)

/** Total da estadia para o grupo: preço por noite × noites × quartos. */
export function totalEstadia(porNoite: number, noites: number, quartos: number): number {
  return Math.round(porNoite * noites * quartos)
}

export const estaGuardado = (trip: Trip, nome: string) => (trip.guardados ?? []).some((n) => mesmaCoisa(n, nome))
export function alternarGuardado(trip: Trip, nome: string): string[] {
  const atual = trip.guardados ?? []
  return estaGuardado(trip, nome) ? atual.filter((n) => !mesmaCoisa(n, nome)) : [...atual, nome]
}

/** Acrescenta ao histórico a estimativa de cada hotel desta geração (uma entrada por geração). */
export function juntarHistorico(hist: Trip['historicoPrecos'], hoteis: Hotel[], em: string): NonNullable<Trip['historicoPrecos']> {
  const out = { ...(hist ?? {}) }
  for (const h of hoteis) {
    const v = midMoney(h.precoMedioNoite)
    if (v == null || !v) continue
    const lista = out[h.nome] ?? []
    if (lista.some((x) => x.em === em)) continue
    out[h.nome] = [...lista, { em, valor: Math.round(v) }].slice(-10)
  }
  return out
}

/** Variação em relação à geração anterior: >0 subiu, <0 desceu; undefined sem histórico. */
export function tendencia(hist: Trip['historicoPrecos'], nome: string): number | undefined {
  const l = hist?.[nome]
  if (!l || l.length < 2) return undefined
  return l[l.length - 1].valor - l[l.length - 2].valor
}
