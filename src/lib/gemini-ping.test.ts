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

import { afterEach, vi } from 'vitest'
import { testGeminiConnection } from './gemini-ping'

describe('timeout', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  it('termina com mensagem se o pedido não responder', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => new Promise((_res, rej) => {
      init.signal!.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' })))
    }))
    const p = testGeminiConnection('k', 'm')
    await vi.advanceTimersByTimeAsync(15001)
    const r = await p
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/15 s/)
  })
})
