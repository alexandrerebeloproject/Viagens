import type { ModuleDef } from '../llm/runModule'
import { IMPREVISTOS_POR_OMISSAO } from '../budget'
import { budgetPrompt } from '../prompts/budget'
import { BudgetSchema, type Budget, type BudgetData } from '../schemas/budget'

export const budgetDef: ModuleDef<Budget, BudgetData> = {
  key: 'budget',
  schema: BudgetSchema,
  dependsOn: ['overview', 'hotels', 'transport', 'experiences', 'itinerary'],
  prompt: (trip) => budgetPrompt(trip),
  postProcess: async (data) => ({ ...data, imprevistosPct: IMPREVISTOS_POR_OMISSAO }),
}
