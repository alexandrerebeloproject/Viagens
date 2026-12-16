import type { ModuleDef } from '../llm/runModule'
import { transportPrompt } from '../prompts/transport'
import { TransportSchema, type TransportData } from '../schemas/transport'

export const transportDef: ModuleDef<TransportData> = {
  key: 'transport',
  schema: TransportSchema,
  dependsOn: ['overview'],
  prompt: (trip) => transportPrompt(trip),
}
