import { db } from './db'
import type { Settings } from './types'

/** Contagem LOCAL do que esta app pediu ao Gemini (a Google não expõe a quota restante por API). */
export interface UsoDia {
  dia: string // AAAA-MM-DD no fuso do Pacífico (a quota diária repõe-se à meia-noite de lá)
  pedidos: number
  pesquisas: number
  tokensEntrada: number
  tokensSaida: number
  porModelo: Record<string, number>
  /** Definido quando a Google respondeu «limite diário atingido». */
  esgotadoEm?: string
  ultimoLimite?: { em: string; detalhe: string }
}

export interface Limites { pedidosDia: number; pesquisasDia: number; pedidosMin: number; tokensMin: number }
export interface UsageMetadata { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number; thoughtsTokenCount?: number }

const SEM_EXPIRAR = 8.64e15 - 1
const FUSO = 'America/Los_Angeles'
const chaveDia = (dia: string) => `usage:${dia}`
const CHAVE_RECENTES = 'usage:recent'

export function diaPT(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

/** Milissegundos até à próxima meia-noite do Pacífico (reposição da quota diária). */
export function msAteReposicao(agora = new Date()): number {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(agora)
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0)
  return (86400 - (n('hour') * 3600 + n('minute') * 60 + n('second'))) * 1000
}

const vazio = (dia: string): UsoDia => ({ dia, pedidos: 0, pesquisas: 0, tokensEntrada: 0, tokensSaida: 0, porModelo: {} })

export async function lerUso(dia = diaPT()): Promise<UsoDia> {
  const e = await db.cache.get(chaveDia(dia))
  return { ...vazio(dia), ...(e?.value as Partial<UsoDia> | undefined) }
}

export async function lerUltimosDias(n = 7, agora = new Date()): Promise<UsoDia[]> {
  const out: UsoDia[] = []
  for (let i = 0; i < n; i++) out.push(await lerUso(diaPT(new Date(agora.getTime() - i * 86400000))))
  return out
}

/** Regista um pedido concluído. Nunca lança erro: contar não pode estragar uma geração. */
export async function registarUso(o: { model: string; pesquisa: boolean; usage?: UsageMetadata; agora?: Date }): Promise<void> {
  try {
    const agora = o.agora ?? new Date()
    const dia = diaPT(agora)
    const entrada = o.usage?.promptTokenCount ?? 0
    const saida = (o.usage?.candidatesTokenCount ?? 0) + (o.usage?.thoughtsTokenCount ?? 0)
    await db.transaction('rw', db.cache, async () => {
      const u = await lerUso(dia)
      u.pedidos += 1
      if (o.pesquisa) u.pesquisas += 1
      u.tokensEntrada += entrada
      u.tokensSaida += saida
      u.porModelo[o.model] = (u.porModelo[o.model] ?? 0) + 1
      await db.cache.put({ key: chaveDia(dia), value: u, expiresAt: SEM_EXPIRAR })
      const rec = ((await db.cache.get(CHAVE_RECENTES))?.value as { t: number; tokens: number }[] | undefined) ?? []
      const t = agora.getTime()
      await db.cache.put({ key: CHAVE_RECENTES, value: [...rec.filter((r) => t - r.t < 300000), { t, tokens: entrada + saida }], expiresAt: SEM_EXPIRAR })
    })
  } catch { /* a contagem é só informativa */ }
}

/** Regista que a Google recusou por quota; se o texto indicar limite diário, marca o dia como esgotado. */
export async function registarLimite(detalhe: string, agora = new Date()): Promise<void> {
  try {
    const dia = diaPT(agora)
    await db.transaction('rw', db.cache, async () => {
      const u = await lerUso(dia)
      u.ultimoLimite = { em: agora.toISOString(), detalhe }
      if (/perday|per day|daily|por dia/i.test(detalhe)) u.esgotadoEm = agora.toISOString()
      await db.cache.put({ key: chaveDia(dia), value: u, expiresAt: SEM_EXPIRAR })
    })
  } catch { /* idem */ }
}

export async function ultimoMinuto(agora = new Date()): Promise<{ pedidos: number; tokens: number }> {
  const rec = ((await db.cache.get(CHAVE_RECENTES))?.value as { t: number; tokens: number }[] | undefined) ?? []
  const r = rec.filter((x) => agora.getTime() - x.t < 60000)
  return { pedidos: r.length, tokens: r.reduce((s, x) => s + x.tokens, 0) }
}

/** Valores de referência por tipo de modelo. Variam por conta e mudam: o utilizador deve ajustá-los
 *  aos que o AI Studio mostra para a sua chave. */
export function limitesPorOmissao(model: string): Limites {
  const m = model.toLowerCase()
  if (m.includes('lite')) return { pedidosDia: 1000, pesquisasDia: 500, pedidosMin: 15, tokensMin: 250000 }
  if (m.includes('pro')) return { pedidosDia: 100, pesquisasDia: 100, pedidosMin: 5, tokensMin: 250000 }
  return { pedidosDia: 250, pesquisasDia: 250, pedidosMin: 10, tokensMin: 250000 }
}

export const limitesEfetivos = (s: Pick<Settings, 'model' | 'quotaLimites'>): Limites => ({ ...limitesPorOmissao(s.model), ...s.quotaLimites })

/** Pedidos por geração: 1 de pesquisa + 1 de estruturação (+ tentativas extra ocasionais). */
export const PEDIDOS_POR_GERACAO = 2
export const PEDIDOS_PLANEAR_TUDO = 8 * PEDIDOS_POR_GERACAO

export interface Estimativa {
  pedidosRestantes: number
  pesquisasRestantes: number
  geracoes: number
  planearTudo: number
  esgotado: boolean
}

export function estimar(uso: UsoDia, l: Limites, pesquisaWeb: boolean): Estimativa {
  const esgotado = !!uso.esgotadoEm
  const pedidosRestantes = esgotado ? 0 : Math.max(0, l.pedidosDia - uso.pedidos)
  const pesquisasRestantes = esgotado ? 0 : Math.max(0, l.pesquisasDia - uso.pesquisas)
  // Cada geração usa 1 pedido com pesquisa (se ligada) e 1 sem pesquisa.
  const porPedidos = Math.floor(pedidosRestantes / PEDIDOS_POR_GERACAO)
  const geracoes = pesquisaWeb ? Math.min(porPedidos, pesquisasRestantes) : porPedidos
  return { pedidosRestantes, pesquisasRestantes, geracoes, planearTudo: Math.floor(geracoes / 8), esgotado }
}
