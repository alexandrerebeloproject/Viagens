import { describe, expect, it } from 'vitest'
import { parseModelList } from './gemini-ping'

describe('parseModelList', () => {
  it('filtra modelos gemini com generateContent', () => {
    const r = parseModelList({ models: [
      { name: 'models/gemini-b', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-a', supportedGenerationMethods: ['generateContent', 'countTokens'] },
      { name: 'models/text-embedding', supportedGenerationMethods: ['embedContent'] },
      { name: 'models/gemma-x', supportedGenerationMethods: ['generateContent'] },
    ] })
    expect(r).toEqual(['gemini-a', 'gemini-b'])
  })
  it('tolera resposta vazia', () => { expect(parseModelList({})).toEqual([]) })
})
