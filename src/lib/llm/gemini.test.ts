import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { GeminiProvider, extractSources, extractText, parseSse } from './gemini'
import { LLMError } from './errors'
import { db } from '../db'
import { diaPT, lerUso } from '../usage'

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const mk = (retryDelaysMs: number[] = [0, 0]) => new GeminiProvider({ apiKey: 'k', model: 'm', retryDelaysMs })
const reply = (text: string, chunks: { uri: string; title: string }[] = []) => ({
  candidates: [{ content: { parts: [{ text }] }, groundingMetadata: { groundingChunks: chunks.map((web) => ({ web })) } }],
})

afterEach(() => vi.unstubAllGlobals())

describe('Gemini helpers', () => {
  it('junta texto ignorando "thoughts" e deduplica fontes', () => {
    const r = { candidates: [{ content: { parts: [{ text: 'a' }, { text: 'x', thought: true }, { text: 'b' }] },
      groundingMetadata: { groundingChunks: [{ web: { uri: 'u1', title: 't1' } }, { web: { uri: 'u1', title: 't1' } }, { web: { uri: 'u2' } }] } }] }
    expect(extractText(r)).toBe('ab')
    expect(extractSources(r)).toEqual([{ title: 't1', url: 'u1', site: 't1' }, { title: 'u2', url: 'u2', site: 'u2' }])
  })
})

describe('GeminiProvider', () => {
  it('research envia googleSearch e chave no cabeçalho e devolve fontes', async () => {
    const f = vi.fn().mockResolvedValue(ok(reply('texto', [{ uri: 'https://a', title: 'Booking' }])))
    vi.stubGlobal('fetch', f)
    const r = await mk().research('prompt', { system: 'sys' })
    expect(r).toEqual({ text: 'texto', sources: [{ title: 'Booking', url: 'https://a', site: 'Booking' }] })
    const [url, init] = f.mock.calls[0]
    expect(url).toContain('/models/m:generateContent')
    expect(init.headers['x-goog-api-key']).toBe('k')
    expect(url).not.toContain('key=')
    const body = JSON.parse(init.body)
    expect(body.tools).toEqual([{ googleSearch: {} }])
    expect(body.systemInstruction.parts[0].text).toBe('sys')
  })

  it('structure usa responseSchema e repara JSON', async () => {
    const f = vi.fn().mockResolvedValue(ok(reply('```json\n{"a":1,}\n```')))
    vi.stubGlobal('fetch', f)
    const r = await mk().structure('t', z.object({ a: z.number() }), { system: 's' })
    expect(r).toEqual({ a: 1 })
    const body = JSON.parse(f.mock.calls[0][1].body)
    expect(body.generationConfig.responseMimeType).toBe('application/json')
    expect(body.generationConfig.responseSchema.type).toBe('object')
    expect(body.tools).toBeUndefined()
  })

  it('structure devolve erro "invalid" com texto bruto se ilegível', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(reply('lixo'))))
    await expect(mk().structure('t', z.object({}), { system: 's' })).rejects.toMatchObject({ kind: 'invalid', rawText: 'lixo' })
  })

  it.each([[401, 'auth'], [403, 'auth'], [404, 'model'], [429, 'quota']])('HTTP %i → %s', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))
    await expect(mk().research('p', { system: 's' })).rejects.toMatchObject({ kind })
  })

  it('400 com "API key not valid" → auth', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('API key not valid', { status: 400 })))
    await expect(mk().research('p', { system: 's' })).rejects.toMatchObject({ kind: 'auth' })
  })

  it('repete em 503 e acaba por ter sucesso', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(ok(reply('ok')))
    vi.stubGlobal('fetch', f)
    expect((await mk().research('p', { system: 's' })).text).toBe('ok')
    expect(f).toHaveBeenCalledTimes(3)
  })

  it('desiste após as tentativas em 503', async () => {
    const f = vi.fn().mockResolvedValue(new Response('', { status: 503 }))
    vi.stubGlobal('fetch', f)
    await expect(mk().research('p', { system: 's' })).rejects.toMatchObject({ kind: 'overloaded' })
    expect(f).toHaveBeenCalledTimes(3)
  })

  it('erro de rede e bloqueio de segurança', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(mk().research('p', { system: 's' })).rejects.toMatchObject({ kind: 'network' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ promptFeedback: { blockReason: 'SAFETY' } })))
    await expect(mk().research('p', { system: 's' })).rejects.toBeInstanceOf(LLMError)
  })

  it('cancelamento pelo utilizador', async () => {
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => rej(new Error('abort')))))
    const ctrl = new AbortController()
    const p = mk().research('p', { system: 's', signal: ctrl.signal })
    ctrl.abort()
    await expect(p).rejects.toMatchObject({ kind: 'cancelled' })
  })

  it('timeout interno', async () => {
    vi.stubGlobal('fetch', (_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => rej(new Error('abort')))))
    const p = new GeminiProvider({ apiKey: 'k', model: 'm', timeoutMs: 10 })
    await expect(p.research('p', { system: 's' })).rejects.toMatchObject({ kind: 'timeout' })
  })

  it('chat em streaming junta os pedaços', async () => {
    const sse = `data: ${JSON.stringify(reply('Olá '))}\r\n\r\ndata: ${JSON.stringify(reply('mundo'))}\n\n`
    const enc = new TextEncoder().encode(sse)
    const stream = new ReadableStream({ start(c) { c.enqueue(enc.slice(0, 20)); c.enqueue(enc.slice(20)); c.close() } })
    const f = vi.fn().mockResolvedValue(new Response(stream, { status: 200 }))
    vi.stubGlobal('fetch', f)
    let out = ''
    for await (const t of mk().chat([{ role: 'user', content: 'oi' }, { role: 'assistant', content: 'x' }], { system: 's', useSearch: true })) out += t
    expect(out).toBe('Olá mundo')
    const body = JSON.parse(f.mock.calls[0][1].body)
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(['user', 'model'])
    expect(body.tools).toEqual([{ googleSearch: {} }])
    expect(f.mock.calls[0][0]).toContain('streamGenerateContent?alt=sse')
  })

  it('parseSse ignora [DONE] e fragmentos inválidos', async () => {
    const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: {x\n\ndata: [DONE]\n\ndata: {"a":1}\n\n')); c.close() } })
    const out: unknown[] = []
    for await (const e of parseSse(stream)) out.push(e)
    expect(out).toEqual([{ a: 1 }])
  })
})

describe('structure: plano B para esquemas complexos', () => {
  it('se o Google recusar o esquema (400) repete com o esquema no prompt', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(new Response('schema too complex', { status: 400 }))
      .mockResolvedValueOnce(ok(reply('{"a":2}')))
    vi.stubGlobal('fetch', f)
    expect(await mk().structure('t', z.object({ a: z.number() }), { system: 's' })).toEqual({ a: 2 })
    const second = JSON.parse(f.mock.calls[1][1].body)
    expect(second.generationConfig.responseSchema).toBeUndefined()
    expect(second.contents[0].parts[0].text).toContain('ESQUEMA JSON')
  })
  it('não repete em erros de chave', async () => {
    const f = vi.fn().mockResolvedValue(new Response('API key not valid', { status: 400 }))
    vi.stubGlobal('fetch', f)
    await expect(mk().structure('t', z.object({}), { system: 's' })).rejects.toMatchObject({ kind: 'auth' })
    expect(f).toHaveBeenCalledTimes(1)
  })
})

describe('quota e pesquisa web', () => {
  it('429 inclui o motivo devolvido pelo Google', async () => {
    const body = JSON.stringify({ error: { message: 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0\nMais texto', details: [{ retryDelay: '39s' }] } })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status: 429 })))
    const e = (await mk().research('p', { system: 's' }).catch((x: unknown) => x)) as LLMError
    expect(e.kind).toBe('quota')
    expect(e.message).toContain('generate_content_free_tier_requests, limit: 0')
    expect(e.message).toContain('repetir em 39s')
    expect(e.message).not.toContain('Mais texto')
  })
  it('com pesquisa desligada não envia a ferramenta googleSearch', async () => {
    const f = vi.fn().mockResolvedValue(ok(reply('texto')))
    vi.stubGlobal('fetch', f)
    await new GeminiProvider({ apiKey: 'k', model: 'm', useSearch: false }).research('prompt', { system: 's' })
    const body = JSON.parse(f.mock.calls[0][1].body)
    expect(body.tools).toBeUndefined()
    expect(body.contents[0].parts[0].text).toContain('não tens acesso à web')
  })
})

describe('GeminiProvider — contagem de uso', () => {
  it('regista pedidos e tokens de cada resposta, e o limite diário', async () => {
    await db.cache.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ ...reply('texto'), usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 30 } })))
    await mk().research('p', { system: 's' })
    await new Promise((r) => setTimeout(r, 30))
    expect(await lerUso(diaPT())).toMatchObject({ pedidos: 1, pesquisas: 1, tokensEntrada: 120, tokensSaida: 30 })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel' } }), { status: 429 })))
    await expect(mk().research('p', { system: 's' })).rejects.toMatchObject({ kind: 'quota' })
    await new Promise((r) => setTimeout(r, 30))
    expect((await lerUso(diaPT())).esgotadoEm).toBeDefined()
  })

  it('o chat devolve as fontes citadas através de onSources', async () => {
    const chunk = { candidates: [{ content: { parts: [{ text: 'Olá' }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://a.pt', title: 'a.pt' } }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 1 } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(`data: ${JSON.stringify(chunk)}\n\n`, { status: 200 })))
    let fontes: unknown
    let out = ''
    for await (const t of mk().chat([{ role: 'user', content: 'x' }], { system: 's', useSearch: true, onSources: (f) => { fontes = f } })) out += t
    expect(out).toBe('Olá')
    expect(fontes).toEqual([{ title: 'a.pt', url: 'https://a.pt', site: 'a.pt' }])
  })
})
