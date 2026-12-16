import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { AnthropicProvider, extractSources, extractText } from './anthropic'

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const mk = (useSearch = true) => new AnthropicProvider({ apiKey: 'k', model: 'm', retryDelaysMs: [0, 0], useSearch })
afterEach(() => vi.unstubAllGlobals())

describe('Anthropic', () => {
  it('extrai texto e fontes (citações + resultados), sem repetições', () => {
    const r = { content: [
      { type: 'web_search_tool_result', content: [{ type: 'web_search_result', url: 'https://a', title: 'A' }, { type: 'web_search_result', url: 'https://b', title: 'B' }] },
      { type: 'text', text: 'olá ', citations: [{ type: 'web_search_result_location', url: 'https://a', title: 'A' }] },
      { type: 'text', text: 'mundo' },
    ] }
    expect(extractText(r)).toBe('olá mundo')
    expect(extractSources(r).map((s) => s.url)).toEqual(['https://a', 'https://b'])
  })

  it('research envia web_search, chave e cabeçalho de acesso direto do navegador', async () => {
    const f = vi.fn().mockResolvedValue(ok({ content: [{ type: 'text', text: 'texto' }] }))
    vi.stubGlobal('fetch', f)
    const r = await mk().research('p', { system: 's' })
    expect(r.text).toBe('texto')
    const [url, init] = f.mock.calls[0]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(init.headers['x-api-key']).toBe('k')
    expect(init.headers['anthropic-dangerous-direct-browser-access']).toBe('true')
    const body = JSON.parse(init.body)
    expect(body.tools[0]).toMatchObject({ type: 'web_search_20250305', name: 'web_search' })
    expect(body.system).toBe('s')
  })

  it('sem pesquisa web não envia a ferramenta', async () => {
    const f = vi.fn().mockResolvedValue(ok({ content: [{ type: 'text', text: 'x' }] }))
    vi.stubGlobal('fetch', f)
    await mk(false).research('p', { system: 's' })
    expect(JSON.parse(f.mock.calls[0][1].body).tools).toBeUndefined()
  })

  it('structure força a ferramenta com o esquema e devolve o input', async () => {
    const f = vi.fn().mockResolvedValue(ok({ content: [{ type: 'tool_use', name: 'guardar_dados', input: { a: 1 } }] }))
    vi.stubGlobal('fetch', f)
    const out = await mk().structure('texto', z.object({ a: z.number() }), { system: 's' })
    expect(out).toEqual({ a: 1 })
    const body = JSON.parse(f.mock.calls[0][1].body)
    expect(body.tool_choice).toEqual({ type: 'tool', name: 'guardar_dados' })
    expect(body.tools[0].input_schema.properties.a.type).toBe('number')
  })

  it.each([[401, 'auth'], [404, 'model'], [429, 'quota'], [529, 'overloaded']])('HTTP %i → %s', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(new Response('{}', { status }))))
    await expect(mk().research('p', { system: 's' })).rejects.toMatchObject({ kind })
  })

  it('chat em streaming junta os text_delta', async () => {
    const sse = [
      { type: 'message_start' },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Olá ' } },
      { type: 'content_block_delta', delta: { type: 'text_delta', text: 'mundo' } },
      { type: 'message_stop' },
    ].map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(sse, { status: 200 })))
    let out = ''
    for await (const t of mk().chat([{ role: 'user', content: 'x' }], { system: 's', useSearch: false })) out += t
    expect(out).toBe('Olá mundo')
  })
})
