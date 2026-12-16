import type { ModuleDef } from '../llm/runModule'
import { connectionsPrompt } from '../prompts/connections'
import { ConnectionsSchema, type ConnectionsData } from '../schemas/connections'

export const connectionsDef: ModuleDef<ConnectionsData> = {
  key: 'connections',
  schema: ConnectionsSchema,
  prompt: (trip) => connectionsPrompt(trip),
}
