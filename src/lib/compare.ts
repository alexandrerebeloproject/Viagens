import { CRITERIOS, PESOS, PERFIS_RANKING, type CompareData, type CompareDestino, type PerfilRankingKey } from './schemas/compare'
import type { TravelerProfile } from './types'

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Média ponderada (1–10) de um destino para um perfil. */
export function pontuacao(d: CompareDestino, perfil: PerfilRankingKey): number {
  const pesos = PESOS[perfil]
  let soma = 0, peso = 0
  for (const c of CRITERIOS) {
    const w = pesos[c.key]
    soma += w * d[c.key].nota
    peso += w
  }
  return peso ? Math.round((soma / peso) * 100) / 100 : 0
}

export interface LinhaRanking { nome: string; pontos: number }

/** Ranking calculado em código, do melhor para o pior. */
export function rankingPonderado(destinos: CompareDestino[], perfil: PerfilRankingKey): LinhaRanking[] {
  return destinos.map((d) => ({ nome: d.nome, pontos: pontuacao(d, perfil) }))
    .sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome))
}

/** Perfil de ranking que melhor corresponde ao perfil de viajante. */
export function perfilRankingDe(p: Pick<TravelerProfile, 'tipo'>): PerfilRankingKey {
  return ({ familia: 'familias', casal: 'casais', solo: 'soloTravel', amigos: 'aventura' } as const)[p.tipo]
}

export const labelPerfil = (k: PerfilRankingKey) => PERFIS_RANKING.find((p) => p.key === k)!.label

/** Cor de fundo do heatmap: vermelho (1) → amarelo (5,5) → verde (10). */
export function corHeat(nota: number): string {
  const t = Math.max(0, Math.min(1, (nota - 1) / 9))
  const hue = Math.round(t * 120)
  return `hsl(${hue} 65% 80%)`
}

/** Garante que os nomes do LLM coincidem com os pedidos (ordem e grafia do utilizador). */
export function alinharNomes(data: CompareData, pedidos: string[]): CompareData {
  const mapa = (nome: string): string => {
    const n = norm(nome)
    return pedidos.find((p) => norm(p) === n) ?? pedidos.find((p) => norm(p).includes(n) || n.includes(norm(p))) ?? nome
  }
  const destinos = data.destinos.map((d) => ({ ...d, nome: mapa(d.nome) }))
  destinos.sort((a, b) => pedidos.indexOf(a.nome) - pedidos.indexOf(b.nome))
  const rankings = Object.fromEntries(
    Object.entries(data.rankings).map(([k, v]) => [k, v.map((e) => ({ ...e, destino: mapa(e.destino) }))]),
  ) as CompareData['rankings']
  return { destinos, rankings }
}

/** Mês a partir de 'AAAA-MM'. */
export const mesDe = (ym: string) => Number(ym.slice(5, 7))
