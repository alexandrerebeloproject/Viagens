import { z } from 'zod'
import { MoneySchema } from './common'

export const CRITERIOS = [
  { key: 'clima', label: 'Clima' },
  { key: 'seguranca', label: 'Segurança' },
  { key: 'custo', label: 'Custo (10 = mais barato)' },
  { key: 'gastronomia', label: 'Gastronomia' },
  { key: 'transportes', label: 'Transportes' },
  { key: 'hoteis', label: 'Hotéis' },
  { key: 'atracoes', label: 'Atrações' },
  { key: 'facilidadeDeslocacao', label: 'Facilidade de deslocação' },
  { key: 'vidaNoturna', label: 'Vida noturna' },
  { key: 'praias', label: 'Praias' },
  { key: 'cultura', label: 'Cultura' },
  { key: 'compras', label: 'Compras' },
] as const
export type CriterioKey = (typeof CRITERIOS)[number]['key']

export const PERFIS_RANKING = [
  { key: 'familias', label: 'Famílias' },
  { key: 'casais', label: 'Casais' },
  { key: 'soloTravel', label: 'Viajantes a solo' },
  { key: 'aventura', label: 'Aventura' },
  { key: 'luxo', label: 'Luxo' },
  { key: 'orcamentoReduzido', label: 'Orçamento reduzido' },
] as const
export type PerfilRankingKey = (typeof PERFIS_RANKING)[number]['key']

/** Pesos (0–5) de cada critério por tipo de viajante; usados no ranking calculado pela app. */
export const PESOS: Record<PerfilRankingKey, Record<CriterioKey, number>> = {
  familias:          { clima: 3, seguranca: 5, custo: 3, gastronomia: 2, transportes: 3, hoteis: 3, atracoes: 4, facilidadeDeslocacao: 5, vidaNoturna: 0, praias: 4, cultura: 2, compras: 1 },
  casais:            { clima: 3, seguranca: 3, custo: 2, gastronomia: 4, transportes: 2, hoteis: 4, atracoes: 3, facilidadeDeslocacao: 2, vidaNoturna: 3, praias: 3, cultura: 4, compras: 2 },
  soloTravel:        { clima: 2, seguranca: 5, custo: 4, gastronomia: 3, transportes: 4, hoteis: 2, atracoes: 3, facilidadeDeslocacao: 4, vidaNoturna: 4, praias: 1, cultura: 3, compras: 1 },
  aventura:          { clima: 4, seguranca: 3, custo: 2, gastronomia: 1, transportes: 2, hoteis: 1, atracoes: 5, facilidadeDeslocacao: 2, vidaNoturna: 1, praias: 3, cultura: 2, compras: 0 },
  luxo:              { clima: 3, seguranca: 4, custo: 0, gastronomia: 5, transportes: 2, hoteis: 5, atracoes: 3, facilidadeDeslocacao: 3, vidaNoturna: 3, praias: 3, cultura: 3, compras: 5 },
  orcamentoReduzido: { clima: 2, seguranca: 3, custo: 5, gastronomia: 3, transportes: 4, hoteis: 3, atracoes: 3, facilidadeDeslocacao: 4, vidaNoturna: 2, praias: 2, cultura: 3, compras: 1 },
}

const criterio = () => z.object({
  nota: z.number().min(1).max(10).describe('Nota de 1 a 10 (10 = melhor)'),
  resumo: z.string().describe('Justificação curta com factos'),
})

const rankingEntry = z.object({
  destino: z.string().describe('Nome do destino, exatamente como na lista fornecida'),
  justificacao: z.string(),
})

export const CompareSchema = z.object({
  destinos: z.array(z.object({
    nome: z.string().describe('Nome do destino, exatamente como na lista fornecida'),
    clima: criterio(),
    seguranca: criterio(),
    custo: criterio().describe('10 = muito barato, 1 = muito caro'),
    gastronomia: criterio(),
    transportes: criterio(),
    hoteis: criterio(),
    atracoes: criterio(),
    facilidadeDeslocacao: criterio(),
    vidaNoturna: criterio(),
    praias: criterio(),
    cultura: criterio(),
    compras: criterio(),
    custoDiarioEstimado: MoneySchema.describe('Custo diário estimado por pessoa (alojamento, comida, transportes locais, atividades)'),
    resumo: z.string().optional().describe('Uma frase de síntese'),
  })).min(2),
  rankings: z.object({
    familias: z.array(rankingEntry),
    casais: z.array(rankingEntry),
    soloTravel: z.array(rankingEntry),
    aventura: z.array(rankingEntry),
    luxo: z.array(rankingEntry),
    orcamentoReduzido: z.array(rankingEntry),
  }),
})
export type CompareData = z.infer<typeof CompareSchema>
export type CompareDestino = CompareData['destinos'][number]
