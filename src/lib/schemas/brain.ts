import { z } from 'zod'

export const TIPOS_INSIGHT = ['poupanca', 'armadilha', 'alternativa', 'local_escondido', 'conflito', 'decisao'] as const
export type TipoInsight = (typeof TIPOS_INSIGHT)[number]
export const PAGINAS = ['planeador', 'itinerario', 'hoteis', 'transportes', 'orcamento', 'experiencias', 'concierge', 'geral'] as const
export type Pagina = (typeof PAGINAS)[number]

export const BrainSchema = z.object({
  insights: z.array(z.object({
    tipo: z.enum(TIPOS_INSIGHT),
    titulo: z.string(),
    texto: z.string().describe('Explicação concreta, com números (minutos, euros) retirados dos dados da viagem'),
    acaoSugerida: z.string().optional(),
    pagina: z.enum(PAGINAS).default('geral').describe('Página da app a que o insight mais se aplica'),
  })).default([]),
})
export type BrainData = z.infer<typeof BrainSchema>
