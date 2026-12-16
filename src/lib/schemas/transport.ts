import { z } from 'zod'
import { MoneySchema } from './common'

export const MODOS = ['aviao', 'comboio', 'metro', 'autocarro', 'taxi', 'uber', 'aluguer_carro', 'caminhada'] as const
export type Modo = (typeof MODOS)[number]
const list = () => z.array(z.string()).default([])
const score = () => z.number().min(1).max(5)

export const TransportSchema = z.object({
  iataOrigem: z.string().optional(),
  iataDestino: z.string().optional(),
  opcoes: z.array(z.object({
    modo: z.enum(MODOS),
    ambito: z.enum(['chegada', 'local']).describe('chegada = origem→destino; local = dentro do destino'),
    disponivel: z.boolean(),
    precoMedio: MoneySchema.optional(),
    tempo: z.string().describe('Duração típica'),
    vantagens: list(),
    desvantagens: list(),
    conforto: score(),
    seguranca: score(),
    sustentabilidade: score().describe('5 = muito sustentável'),
    co2Kg: z.number().optional().describe('CO2 estimado por pessoa, em kg'),
    operadores: list(),
    dicas: z.string().optional(),
  })),
  passesTuristicos: z.array(z.object({ nome: z.string(), preco: MoneySchema, inclui: z.string(), compensaSe: z.string(), siteOficial: z.string().optional().describe('URL https da página oficial de compra deste bilhete/transfer, só se a encontraste na pesquisa; não inventes') })).default([]),
  aeroportoCentro: z.array(z.object({ modo: z.string(), tempo: z.string(), preco: MoneySchema.optional(), siteOficial: z.string().optional().describe('URL https da página oficial de compra deste bilhete/transfer, só se a encontraste na pesquisa; não inventes') })).default([]),
  recomendacoes: z.array(z.object({
    situacao: z.string().describe('Ex.: do aeroporto ao hotel à noite, dia de chuva, família com bagagem, orçamento mínimo'),
    melhorOpcao: z.string(),
    porque: z.string(),
  })).default([]),
})
export type TransportData = z.infer<typeof TransportSchema>
