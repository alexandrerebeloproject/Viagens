import { z } from 'zod'

/** `imprevistos` não vem do LLM: é calculado em código (% configurável sobre o subtotal). */
export const CATEGORIAS_ORCAMENTO = ['voos', 'hoteis', 'refeicoes', 'transportes', 'entradas', 'seguros', 'compras'] as const
export type CategoriaOrcamento = (typeof CATEGORIAS_ORCAMENTO)[number]

const Cenario = () => z.object({
  valor: z.number().min(0).describe('Valor total para TODO o grupo, na moeda da viagem'),
  detalhe: z.string().describe('Como chegaste ao valor, ex.: 3 noites × 85 €'),
})

export const BudgetSchema = z.object({
  categorias: z.array(z.object({
    categoria: z.enum(CATEGORIAS_ORCAMENTO),
    economico: Cenario(),
    intermedio: Cenario(),
    base: z.string().describe('Base de cálculo, ex.: 2 pessoas × 3 noites'),
  })),
  pressupostos: z.array(z.string()).default([]),
  dicasPoupanca: z.array(z.string()).default([]),
  sugestoesCorte: z.array(z.object({ onde: z.string(), poupanca: z.number().min(0).describe('Poupança estimada na moeda da viagem'), como: z.string() })).default([])
    .describe('Cortes concretos para o caso de o orçamento ser excedido'),
})
export type Budget = z.infer<typeof BudgetSchema>
export type BudgetData = Budget & { imprevistosPct: number }
