import { describe, expect, it } from 'vitest'
import { extractJson } from './jsonRepair'

describe('extractJson', () => {
  it('lê JSON limpo', () => expect(extractJson('{"a":1}')).toEqual({ a: 1 }))
  it('remove cercas de código e texto à volta', () => {
    expect(extractJson('Aqui está:\n```json\n{"a":[1,2]}\n```\nBoa viagem!')).toEqual({ a: [1, 2] })
  })
  it('remove vírgulas finais', () => expect(extractJson('{"a":[1,2,],"b":2,}')).toEqual({ a: [1, 2], b: 2 }))
  it('fecha JSON truncado', () => {
    expect(extractJson('{"a":[{"x":1},{"x":2')).toEqual({ a: [{ x: 1 }, { x: 2 }] })
  })
  it('fecha string truncada', () => {
    expect(extractJson('{"nome":"Colis')).toEqual({ nome: 'Colis' })
  })
  it('aceita arrays na raiz', () => expect(extractJson('[1,2,3]')).toEqual([1, 2, 3]))
  it('falha sem JSON', () => expect(() => extractJson('sem dados')).toThrow())
})
