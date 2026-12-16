import { z } from 'zod'
import { MoneySchema } from './common'

export const BestWeekSchema = z.object({
  janelas: z.array(z.object({
    inicio: z.string().describe('Data de partida AAAA-MM-DD, exatamente como na lista de candidatos'),
    voos: MoneySchema.describe('Voos ida e volta para TODO o grupo'),
    hoteis: MoneySchema.describe('Alojamento total para toda a estadia e todo o grupo'),
    restantes: MoneySchema.describe('Refeições, transportes locais e atividades, total para a estadia e o grupo'),
    fatores: z.array(z.string()).default([]).describe('O que torna esta data mais cara ou mais barata (feriados, eventos, época, dia da semana do voo)'),
  })).min(1),
  pressupostos: z.array(z.string()).default([]),
  dicas: z.array(z.string()).default([]),
})
export type BestWeekData = z.infer<typeof BestWeekSchema>
