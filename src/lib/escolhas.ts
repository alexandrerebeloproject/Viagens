import { mesmaCoisa } from './nomes'
import { numeroDeDias } from './prompts/itinerary'
import type { CategoriaEscolha, Escolha, Trip, UnidadePreco } from './types'

export const CATEGORIA_ESCOLHA: Record<CategoriaEscolha, string> = {
  hotel: 'Alojamento', transporte: 'Transportes', atividade: 'Atividades e visitas', restaurante: 'Restaurantes', outro: 'Outros',
}
export const CATEGORIAS_ESCOLHA = Object.keys(CATEGORIA_ESCOLHA) as CategoriaEscolha[]
export const UNIDADE_LABEL: Record<UnidadePreco, string> = { pessoa: 'por pessoa', grupo: 'para o grupo', noite: 'por noite (quarto)' }

export interface Candidato {
  categoria: CategoriaEscolha
  nome: string
  /** Estimativa da app (intervalo); omitir se não houver preço. */
  money?: { min: number; max: number; moeda: string }
  unidade: UnidadePreco
  quantidade?: number
  dia?: number
  link?: string
}

const meio = (m: { min: number; max: number }) => Math.round(((m.min + m.max) / 2) * 100) / 100
export const pessoasDa = (trip: Trip) => Math.max(1, trip.perfil.adultos + trip.perfil.criancas)
/** Quartos assumidos: um por cada 2 adultos (as crianças dormem com os pais). */
export const quartosDa = (trip: Trip) => Math.max(1, Math.ceil(trip.perfil.adultos / 2))
export const noitesDa = (trip: Trip) => Math.max(1, numeroDeDias(trip) - 1)

export const escolhasDe = (trip: Trip): Escolha[] => trip.escolhas ?? []

/** Procura uma escolha com o mesmo nome (ignora acentos e palavras supérfluas). */
export function procurarEscolha(trip: Trip, nome: string): Escolha | undefined {
  return escolhasDe(trip).find((e) => mesmaCoisa(e.nome, nome))
}

export function novaEscolha(trip: Trip, c: Candidato, agora = new Date()): Escolha {
  return {
    id: crypto.randomUUID(), categoria: c.categoria, nome: c.nome, origem: 'sugerida',
    preco: c.money ? meio(c.money) : 0, moeda: c.money?.moeda ?? trip.moeda,
    ...(c.money ? { estimativa: { min: c.money.min, max: c.money.max } } : {}),
    unidade: c.unidade, quantidade: c.quantidade ?? (c.unidade === 'noite' ? noitesDa(trip) : 1),
    ...(c.dia != null ? { dia: c.dia } : {}), ...(c.link ? { link: c.link } : {}),
    reservado: false, criadaEm: agora.toISOString(),
  }
}

/** Adiciona (se não existir) ou retira a escolha. Devolve o novo array. */
export function alternarEscolha(trip: Trip, c: Candidato): Escolha[] {
  const atual = escolhasDe(trip)
  const ja = procurarEscolha(trip, c.nome)
  return ja ? atual.filter((e) => e.id !== ja.id) : [...atual, novaEscolha(trip, c)]
}

/** Total de uma escolha para o grupo, na sua moeda. */
export function totalEscolha(e: Escolha, trip: Trip): number {
  const mult = e.unidade === 'pessoa' ? pessoasDa(trip) : e.unidade === 'noite' ? quartosDa(trip) : 1
  return Math.round(e.preco * e.quantidade * mult * 100) / 100
}

export interface ResumoEscolhas {
  n: number
  total: number
  porPessoa: number
  porDia: number
  reservadoValor: number
  porReservarValor: number
  nReservadas: number
  nPorReservar: number
  semPreco: number
  moedaDiferente: number
  porCategoria: { categoria: CategoriaEscolha; n: number; total: number; pct: number }[]
  /** Quanto das escolhas ainda é a estimativa da app (não ajustada por ti). */
  estimadoPct: number
}

export function resumoEscolhas(trip: Trip): ResumoEscolhas {
  const lista = escolhasDe(trip)
  const contaveis = lista.filter((e) => e.moeda === trip.moeda)
  const total = contaveis.reduce((s, e) => s + totalEscolha(e, trip), 0)
  const reservadoValor = contaveis.filter((e) => e.reservado).reduce((s, e) => s + totalEscolha(e, trip), 0)
  const porCategoria = CATEGORIAS_ESCOLHA.map((categoria) => {
    const doGrupo = contaveis.filter((e) => e.categoria === categoria)
    const t = doGrupo.reduce((s, e) => s + totalEscolha(e, trip), 0)
    return { categoria, n: lista.filter((e) => e.categoria === categoria).length, total: t, pct: total > 0 ? Math.round((t / total) * 100) : 0 }
  }).filter((c) => c.n > 0)
  const comPreco = contaveis.filter((e) => e.preco > 0)
  const estimados = comPreco.filter((e) => !e.precoAjustado && e.origem === 'sugerida')
  return {
    n: lista.length, total, porPessoa: total / pessoasDa(trip), porDia: total / Math.max(1, numeroDeDias(trip)),
    reservadoValor, porReservarValor: total - reservadoValor,
    nReservadas: lista.filter((e) => e.reservado).length, nPorReservar: lista.filter((e) => !e.reservado).length,
    semPreco: lista.filter((e) => e.preco <= 0).length, moedaDiferente: lista.length - contaveis.length,
    porCategoria, estimadoPct: comPreco.length ? Math.round((estimados.length / comPreco.length) * 100) : 0,
  }
}

/** Há uma escolha já marcada como reservada com este nome? (usado pelos insights «Reservar…») */
export function reservadaPorEscolha(trip: Trip, nome: string): boolean {
  return escolhasDe(trip).some((e) => e.reservado && mesmaCoisa(e.nome, nome))
}

export function atualizarEscolha(lista: Escolha[], id: string, patch: Partial<Escolha>): Escolha[] {
  return lista.map((e) => (e.id === id ? { ...e, ...patch } : e))
}

export function marcarReservado(lista: Escolha[], id: string, reservado: boolean, agora = new Date()): Escolha[] {
  return atualizarEscolha(lista, id, { reservado, reservadoEm: reservado ? agora.toISOString() : undefined })
}

export function ajustarPreco(lista: Escolha[], id: string, preco: number): Escolha[] {
  return atualizarEscolha(lista, id, { preco: Math.max(0, preco), precoAjustado: true, precoDoSite: false })
}

/** Heurística para classificar blocos do itinerário. */
export const categoriaDeBloco = (atividade: string): CategoriaEscolha => (/almo[cç]o|jantar|restaurante|refei[cç][aã]o|pequeno[- ]almo[cç]o|brunch|degusta/i.test(atividade) ? 'restaurante' : 'atividade')
