import { z } from 'zod'
import { MoneySchema, PlaceSchema } from './common'

const list = () => z.array(z.string()).default([])
const ranking = () => z.array(z.object({ nome: z.string(), motivo: z.string() })).default([])

export const HotelSchema = z.object({
  nome: z.string(),
  localizacao: PlaceSchema,
  categoria: z.number().describe('Estrelas (1-5); 0 se não classificado'),
  precoMedioNoite: MoneySchema,
  avaliacao: z.object({ nota: z.number(), escala: z.number().describe('Ex.: 10'), fonte: z.string(), numAvaliacoes: z.number().optional().describe('Nº de avaliações na fonte') }).optional(),
  tipo: z.string().optional().describe('hotel, apartamento, hostel, guesthouse ou resort'),
  pequenoAlmoco: z.boolean().optional().describe('Pequeno-almoço incluído no preço habitual'),
  cancelamentoGratis: z.boolean().optional().describe('Há tarifas com cancelamento gratuito'),
  vantagens: list(),
  desvantagens: list(),
  distanciaAtracoes: z.array(z.object({ atracao: z.string(), km: z.number(), minutosAPe: z.number() })).default([]),
  acessoTransportes: z.string(),
  perfilIdeal: list().describe('Ex.: casais, famílias, solo, negócios'),
  relacaoQualidadePreco: z.number().min(1).max(10),
})
export type Hotel = z.infer<typeof HotelSchema>

export const HotelsSchema = z.object({
  bairros: z.array(z.object({ nome: z.string(), perfil: z.string(), pros: list(), contras: list() })).default([]),
  hoteis: z.array(HotelSchema),
  rankings: z.object({
    avaliacoes: ranking(), melhorPreco: ranking(), familias: ranking(), casais: ranking(),
  }),
})
export type HotelsData = z.infer<typeof HotelsSchema>
