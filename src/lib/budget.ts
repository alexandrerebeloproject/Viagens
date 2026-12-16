import type { BudgetData } from './schemas/budget'

export type Cenario = 'economico' | 'intermedio'
export const CENARIOS: Cenario[] = ['economico', 'intermedio']
export const CENARIO_LABEL: Record<Cenario, string> = { economico: 'Económico', intermedio: 'Intermédio' }
export const IMPREVISTOS_POR_OMISSAO = 10

const round2 = (n: number) => Math.round(n * 100) / 100
const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0)

export function subtotal(d: Pick<BudgetData, 'categorias'>, c: Cenario): number {
  return round2(d.categorias.reduce((s, x) => s + num(x[c].valor), 0))
}

export function imprevistos(d: Pick<BudgetData, 'categorias' | 'imprevistosPct'>, c: Cenario): number {
  return round2(subtotal(d, c) * Math.max(0, num(d.imprevistosPct)) / 100)
}

export function total(d: Pick<BudgetData, 'categorias' | 'imprevistosPct'>, c: Cenario): number {
  return round2(subtotal(d, c) + imprevistos(d, c))
}

export const porPessoa = (valor: number, pessoas: number): number => round2(valor / Math.max(1, pessoas))
export const porDia = (valor: number, dias: number): number => round2(valor / Math.max(1, dias))

export interface Parcela { categoria: string; valor: number; pct: number }

/** Parcelas por categoria (incluindo imprevistos) com a percentagem do total. */
export function parcelas(d: Pick<BudgetData, 'categorias' | 'imprevistosPct'>, c: Cenario): Parcela[] {
  const t = total(d, c)
  const base = d.categorias.map((x) => ({ categoria: x.categoria as string, valor: num(x[c].valor) }))
  const todas = [...base, { categoria: 'imprevistos', valor: imprevistos(d, c) }]
  return todas.map((p) => ({ ...p, pct: t > 0 ? round2((p.valor / t) * 100) : 0 }))
}

export interface Comparacao { estado: 'sem_orcamento' | 'dentro' | 'excedido'; diferenca: number; pct: number }

/** Compara o total com o orçamento do utilizador. `diferenca` > 0 = sobra; < 0 = excede. */
export function compararOrcamento(totalCenario: number, orcamento?: number): Comparacao {
  if (!orcamento || orcamento <= 0) return { estado: 'sem_orcamento', diferenca: 0, pct: 0 }
  const diferenca = round2(orcamento - totalCenario)
  return { estado: diferenca < 0 ? 'excedido' : 'dentro', diferenca, pct: round2((totalCenario / orcamento) * 100) }
}

export const converter = (valor: number, taxa?: number): number | undefined => (taxa && taxa > 0 ? round2(valor * taxa) : undefined)

/** Devolve novos dados com um valor editado; ignora valores inválidos (negativos, NaN). */
export function editarValor(d: BudgetData, categoria: string, c: Cenario, valor: number): BudgetData {
  if (!Number.isFinite(valor) || valor < 0) return d
  return { ...d, categorias: d.categorias.map((x) => (x.categoria === categoria ? { ...x, [c]: { ...x[c], valor: round2(valor) } } : x)) }
}

export function editarImprevistos(d: BudgetData, pct: number): BudgetData {
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return d
  return { ...d, imprevistosPct: pct }
}

export const CATEGORIA_LABEL: Record<string, string> = {
  voos: 'Voos', hoteis: 'Hotéis', refeicoes: 'Refeições', transportes: 'Transportes locais',
  entradas: 'Entradas e atividades', seguros: 'Seguros', compras: 'Compras', imprevistos: 'Imprevistos',
}
