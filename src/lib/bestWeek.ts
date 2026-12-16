import type { BestWeekData } from './schemas/bestWeek'

export interface BestWeekInput {
  destino: string
  origem: string
  /** Primeiro e último dia em que podes estar de férias (AAAA-MM-DD). */
  janelaInicio: string
  janelaFim: string
  dias: number
  /** Intervalo em dias entre datas de partida candidatas. */
  passo: number
  pessoas: number
  perfil: 'solo' | 'casal' | 'familia' | 'amigos'
  moeda: string
}

export const MAX_CANDIDATAS = 14

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)

/** Passo mínimo para não passar de MAX_CANDIDATAS datas (o utilizador pode pedir mais, não menos). */
export function passoEfetivo(i: Pick<BestWeekInput, 'janelaInicio' | 'janelaFim' | 'dias' | 'passo'>): number {
  const folga = diasEntre(i.janelaInicio, i.janelaFim) - i.dias + 1
  const minimo = Math.max(1, Math.ceil(folga / MAX_CANDIDATAS))
  return Math.max(minimo, Math.max(1, i.passo))
}

/** Datas de partida candidatas: a estadia inteira tem de caber na janela. */
export function datasCandidatas(i: Pick<BestWeekInput, 'janelaInicio' | 'janelaFim' | 'dias' | 'passo'>): string[] {
  const ultima = addDays(i.janelaFim, -(i.dias - 1))
  const passo = passoEfetivo(i)
  const out: string[] = []
  for (let d = i.janelaInicio; d <= ultima; d = addDays(d, passo)) out.push(d)
  return out
}

export interface OpcaoSemana {
  inicio: string
  fim: string
  voos: number
  hoteis: number
  restantes: number
  total: number
  porPessoa: number
  fatores: string[]
  /** Diferença para a opção mais barata. */
  maisCaroQueMelhor: number
  /** Dentro de 3 % da mais barata: escolhe pelo que mais te convém. */
  parecida: boolean
}

const meio = (m: { min: number; max: number }) => (m.min + m.max) / 2
const r0 = (n: number) => Math.round(n)

/** Soma, ordena (mais barata primeiro) e marca as opções parecidas. Só aceita datas candidatas. */
export function rankingSemanas(data: BestWeekData, input: Pick<BestWeekInput, 'janelaInicio' | 'janelaFim' | 'dias' | 'passo' | 'pessoas'>): OpcaoSemana[] {
  const validas = new Set(datasCandidatas(input))
  const vistas = new Set<string>()
  const base = data.janelas.filter((j) => validas.has(j.inicio) && !vistas.has(j.inicio) && vistas.add(j.inicio)).map((j) => {
    const voos = r0(meio(j.voos)), hoteis = r0(meio(j.hoteis)), restantes = r0(meio(j.restantes))
    const total = voos + hoteis + restantes
    return { inicio: j.inicio, fim: addDays(j.inicio, input.dias - 1), voos, hoteis, restantes, total, porPessoa: r0(total / Math.max(1, input.pessoas)), fatores: j.fatores }
  }).sort((a, b) => a.total - b.total || a.inicio.localeCompare(b.inicio))
  const melhor = base[0]?.total ?? 0
  return base.map((o) => ({ ...o, maisCaroQueMelhor: o.total - melhor, parecida: o.total - melhor <= melhor * 0.03 }))
}

export const top3 = (r: OpcaoSemana[]) => r.slice(0, 3)

/** Datas candidatas para as quais o modelo não devolveu estimativa. */
export function datasEmFalta(data: BestWeekData, input: Parameters<typeof datasCandidatas>[0]): string[] {
  const tem = new Set(data.janelas.map((j) => j.inicio))
  return datasCandidatas(input).filter((d) => !tem.has(d))
}
