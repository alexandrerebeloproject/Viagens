import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { MoneySchema } from '../schemas/common'
import { toGeminiSchema } from './schemaConvert'

describe('toGeminiSchema', () => {
  it('mantém só chaves suportadas e marca nullable/required', () => {
    const s = toGeminiSchema(z.object({ a: z.string(), b: z.number().optional(), c: z.string().nullable(), d: z.enum(['x', 'y']), e: z.array(MoneySchema) }))
    expect(s.type).toBe('object')
    expect(s.required).toEqual(['a', 'c', 'd', 'e'])
    const props = s.properties as Record<string, Record<string, unknown>>
    expect(props.c.nullable).toBe(true)
    expect(props.d.enum).toEqual(['x', 'y'])
    expect(JSON.stringify(s)).not.toMatch(/additionalProperties|\$schema|\$ref/)
  })
})
