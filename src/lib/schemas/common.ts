import { z } from 'zod'

export const MoneySchema = z.object({
  min: z.number().describe('Valor mínimo estimado'),
  max: z.number().describe('Valor máximo estimado'),
  moeda: z.string().describe('Código ISO da moeda, ex.: EUR'),
  nota: z.string().optional().describe('Ex.: época do preço ou fonte'),
})

export const PlaceSchema = z.object({
  nome: z.string(),
  morada: z.string().optional(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  bairro: z.string().optional(),
  url: z.string().optional(),
})
