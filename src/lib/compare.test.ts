import { describe, expect, it } from 'vitest'
import { alinharNomes, corHeat, perfilRankingDe, pontuacao, rankingPonderado } from './compare'
import { CRITERIOS, type CompareData, type CompareDestino } from './schemas/compare'
import { compareFixture } from '@/test/fixtures/compare'

const dest = (nome: string, over: Partial<Record<string, number>> = {}): CompareDestino => {
  const d: Record<string, unknown> = { nome, custoDiarioEstimado: { min: 50, max: 100, moeda: 'EUR' } }
  CRITERIOS.forEach((c) => { d[c.key] = { nota: over[c.key] ?? 5, resumo: 'x' } })
  return d as CompareDestino
}

describe('compare', () => {
  it('pontuação ponderada: notas iguais dão essa nota', () => {
    expect(pontuacao(dest('A'), 'luxo')).toBe(5)
  })
  it('o peso do custo separa luxo de orçamento reduzido', () => {
    const barato = dest('Barato', { custo: 10, hoteis: 3, gastronomia: 3, compras: 3 })
    const caro = dest('Caro', { custo: 1, hoteis: 7, gastronomia: 7, compras: 7 })
    expect(rankingPonderado([barato, caro], 'orcamentoReduzido')[0].nome).toBe('Barato')
    expect(rankingPonderado([barato, caro], 'luxo')[0].nome).toBe('Caro')
  })
  it('mapeia o tipo de viajante para o perfil de ranking', () => {
    expect(perfilRankingDe({ tipo: 'familia' })).toBe('familias')
    expect(perfilRankingDe({ tipo: 'solo' })).toBe('soloTravel')
  })
  it('heatmap: vermelho em 1, verde em 10', () => {
    expect(corHeat(1)).toContain('hsl(0 ')
    expect(corHeat(10)).toContain('hsl(120 ')
    expect(corHeat(99)).toContain('hsl(120 ')
  })
  it('alinha os nomes do LLM com os pedidos e ordena', () => {
    const data: CompareData = { destinos: [dest('lisboa'), dest('roma')], rankings: { ...compareFixture.rankings, familias: [{ destino: 'lisboa', justificacao: 'j' }] } }
    const r = alinharNomes(data, ['Roma, Itália', 'Lisboa'])
    expect(r.destinos.map((d) => d.nome)).toEqual(['Roma, Itália', 'Lisboa'])
    expect(r.rankings.familias[0].destino).toBe('Lisboa')
  })
})
