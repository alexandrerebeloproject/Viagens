import type { ModuleDef } from '../llm/runModule'
import { conciergePrompt } from '../prompts/concierge'
import { ConciergeSchema, type ConciergeData } from '../schemas/concierge'

export const conciergeDef: ModuleDef<ConciergeData> = {
  key: 'concierge',
  schema: ConciergeSchema,
  dependsOn: ['overview', 'itinerary', 'hotels', 'transport', 'budget'],
  prompt: (trip) => conciergePrompt(trip),
}
