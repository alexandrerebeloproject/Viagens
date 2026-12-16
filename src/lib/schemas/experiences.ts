import { z } from 'zod'
import { MoneySchema, PlaceSchema } from './common'

export const CATEGORIAS = ['natureza', 'gastronomia', 'cultura', 'aventura', 'historia', 'vida_noturna', 'compras', 'bem_estar', 'familia'] as const
export type Categoria = (typeof CATEGORIAS)[number]

export const ExperienceSchema = z.object({
  nome: z.string(),
  categoria: z.enum(CATEGORIAS),
  descricao: z.string(),
  preco: MoneySchema.describe('Preço por pessoa; 0 se gratuito'),
  duracao: z.string().describe('Ex.: 2h, 1h30, 3 horas'),
  local: PlaceSchema,
  ondeReservar: z.string().describe('Site ou local onde reservar; "sem reserva" se não for preciso'),
  pontuacaoExperiencia: z.number().min(1).max(10).describe('Quão marcante/autêntica é (1-10)'),
  poucoConhecida: z.boolean().describe('true se for uma joia pouco conhecida dos turistas'),
})
export type Experience = z.infer<typeof ExperienceSchema>

export const ExperiencesSchema = z.object({
  experiencias: z.array(ExperienceSchema),
  melhorRelacaoPrecoExperiencia: z.array(z.object({ nome: z.string(), motivo: z.string() })).default([]),
})
export type ExperiencesData = z.infer<typeof ExperiencesSchema>
