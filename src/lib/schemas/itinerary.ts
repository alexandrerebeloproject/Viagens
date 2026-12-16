import { z } from 'zod'
import { MoneySchema, PlaceSchema } from './common'

const list = () => z.array(z.string()).default([])

export const BlocoSchema = z.object({
  hora: z.string().describe('Hora de início, formato 24h HH:MM'),
  atividade: z.string(),
  local: PlaceSchema,
  duracaoMin: z.number().describe('Duração em minutos'),
  deslocacaoAnterior: z.object({
    modo: z.string().describe('a pé, metro, autocarro, táxi…'),
    minutos: z.number(),
    custo: MoneySchema.optional(),
  }).describe('Deslocação desde o bloco anterior (ou desde o hotel, no primeiro bloco)'),
  custo: MoneySchema.optional().describe('Custo por pessoa da atividade'),
  dicaFila: z.string().optional().describe('Como evitar filas'),
  reservaNecessaria: z.boolean(),
  linkReserva: z.string().optional(),
})
export type Bloco = z.infer<typeof BlocoSchema>

export const DiaSchema = z.object({
  numero: z.number(),
  tema: z.string(),
  zona: z.string().describe('Bairro ou zona principal do dia'),
  blocos: z.array(BlocoSchema),
  restaurantes: z.object({
    almoco: z.array(z.object({ nome: z.string(), tipo: z.string().optional(), precoMedio: MoneySchema.optional() })).default([]),
    jantar: z.array(z.object({ nome: z.string(), tipo: z.string().optional(), precoMedio: MoneySchema.optional() })).default([]),
  }),
  fotografia: z.array(z.object({ local: z.string(), melhorHora: z.string(), dica: z.string() })).default([]),
  custoDia: MoneySchema.describe('Custo total estimado do dia por pessoa'),
  planoChuva: list().describe('Alternativas cobertas para este dia'),
})
export type Dia = z.infer<typeof DiaSchema>

export const ItinerarySchema = z.object({
  hotelBase: z.object({ nome: z.string(), motivo: z.string() }).optional().describe('Hotel (ou bairro) base escolhido'),
  resumo: z.string().optional(),
  dias: z.array(DiaSchema),
})
export type ItineraryData = z.infer<typeof ItinerarySchema>
