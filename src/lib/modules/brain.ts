import type { ModuleDef } from '../llm/runModule'
import { brainPrompt } from '../prompts/brain'
import { BrainSchema, type BrainData } from '../schemas/brain'

export const brainDef: ModuleDef<BrainData> = {
  key: 'brain',
  schema: BrainSchema,
  dependsOn: ['overview', 'hotels', 'transport', 'experiences', 'itinerary', 'budget', 'concierge'],
  contextChars: 70000,
  prompt: (trip) => brainPrompt(trip),
}
