import { z } from 'zod'

const ALLOWED = new Set([
  'type', 'format', 'description', 'nullable', 'enum', 'items', 'properties', 'required',
  'minimum', 'maximum', 'minItems', 'maxItems', 'anyOf', 'propertyOrdering',
])

/** Converte um esquema Zod para o subconjunto OpenAPI aceite pelo `responseSchema` do Gemini. */
export function toGeminiSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' })
  return clean(json) as Record<string, unknown>
}

function clean(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(clean)
  if (!node || typeof node !== 'object') return node
  const src = node as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(src)) {
    if (!ALLOWED.has(k)) continue
    if (k === 'properties' && v && typeof v === 'object') {
      out[k] = Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, clean(pv)]))
    } else {
      out[k] = clean(v)
    }
  }
  // Gemini exige `type` em objetos com propriedades e não aceita enums sem type string
  if (out.properties && !out.type) out.type = 'object'
  return out
}
