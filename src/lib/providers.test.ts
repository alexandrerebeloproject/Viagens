import { describe, expect, it } from 'vitest'
import { trocarFornecedor } from './providers'

describe('trocarFornecedor', () => {
  it('guarda a chave atual e começa o novo fornecedor sem chave', () => {
    const r = trocarFornecedor({ provider: 'gemini', apiKey: 'G', model: 'gemini-flash-lite-latest' }, 'anthropic')
    expect(r).toMatchObject({ provider: 'anthropic', apiKey: '', model: 'claude-sonnet-5-5' })
    expect(r.guardados?.gemini).toEqual({ apiKey: 'G', model: 'gemini-flash-lite-latest' })
  })
  it('ao voltar repõe a chave e o modelo guardados', () => {
    const a = trocarFornecedor({ provider: 'gemini', apiKey: 'G', model: 'm1' }, 'anthropic')
    const b = trocarFornecedor({ provider: 'anthropic', apiKey: 'A', model: 'm2', guardados: a.guardados }, 'gemini')
    expect(b).toMatchObject({ provider: 'gemini', apiKey: 'G', model: 'm1' })
    expect(b.guardados?.anthropic).toEqual({ apiKey: 'A', model: 'm2' })
  })
  it('o mesmo fornecedor não altera nada', () => {
    expect(trocarFornecedor({ provider: 'gemini', apiKey: 'G', model: 'm' }, 'gemini')).toEqual({})
  })
})
