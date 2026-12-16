import type { ZodType } from 'zod'
import { z } from 'zod'
import type { Source } from '../types'
import { LLMError, errorFromStatus } from './errors'
import { extractJson } from './jsonRepair'
import type { ChatMsg, LLMProvider } from './provider'

export const ANTHROPIC_BASE = 'https://api.anthropic.com/v1'
export const ANTHROPIC_VERSION = '2023-06-01'
const WEB_SEARCH_TOOL = { type: 'web_search_20250305', name: 'web_search', max_uses: 5 }

export interface AnthropicOptions {
  apiKey: string
  model: string
  timeoutMs?: number
  /** Pesquisa na web (ferramenta web_search). Por omissão ligada. */
  useSearch?: boolean
  retryDelaysMs?: number[]
}

interface Block {
  type: string
  text?: string
  input?: unknown
  citations?: { type?: string; url?: string; title?: string }[]
  content?: unknown
}
interface AnthropicResponse { content?: Block[]; stop_reason?: string }

export function extractText(r: AnthropicResponse): string {
  return (r.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('')
}

/** Fontes citadas no texto + resultados da pesquisa, sem repetições. */
export function extractSources(r: AnthropicResponse): Source[] {
  const seen = new Set<string>()
  const out: Source[] = []
  const add = (url?: string, title?: string) => {
    if (!url || seen.has(url)) return
    seen.add(url)
    out.push({ title: title ?? url, url, site: title ?? url })
  }
  for (const b of r.content ?? []) {
    if (b.type === 'text') b.citations?.forEach((c) => add(c.url, c.title))
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
      (b.content as { url?: string; title?: string }[]).forEach((c) => add(c.url, c.title))
    }
  }
  return out
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export class AnthropicProvider implements LLMProvider {
  constructor(private o: AnthropicOptions) {}

  private async request(body: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
    const delays = this.o.retryDelaysMs ?? [2000, 5000]
    for (let attempt = 0; ; attempt++) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort('timeout'), this.o.timeoutMs ?? 180000)
      const onAbort = () => ctrl.abort('cancelled')
      signal?.addEventListener('abort', onAbort)
      try {
        const res = await fetch(`${ANTHROPIC_BASE}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.o.apiKey.trim(),
            'anthropic-version': ANTHROPIC_VERSION,
            // Necessário para chamar a API diretamente do navegador (a chave é a do próprio utilizador).
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify({ model: this.o.model, ...body }),
          signal: ctrl.signal,
        })
        if (res.ok) return res
        const err = errorFromStatus(res.status, await res.text().catch(() => ''))
        if (err.kind === 'overloaded' && attempt < delays.length) {
          await sleep(delays[attempt])
          continue
        }
        throw err
      } catch (e) {
        if (e instanceof LLMError) throw e
        if (signal?.aborted) throw new LLMError('cancelled')
        if (ctrl.signal.aborted) throw new LLMError('timeout')
        throw new LLMError('network')
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
      }
    }
  }

  async research(prompt: string, opts: { system: string; signal?: AbortSignal }) {
    const search = this.o.useSearch !== false
    const aviso = search ? '' : 'NOTA: não tens acesso à web neste pedido. Responde com o teu conhecimento, indica claramente que preços e horários podem estar desatualizados e não inventes dados que não conheças.\n\n'
    const res = await this.request({
      max_tokens: 8000,
      system: opts.system,
      messages: [{ role: 'user', content: aviso + prompt }],
      ...(search ? { tools: [WEB_SEARCH_TOOL] } : {}),
    }, opts.signal)
    const json = (await res.json()) as AnthropicResponse
    const text = extractText(json)
    if (!text.trim()) throw new LLMError('invalid', 'resposta vazia')
    return { text, sources: extractSources(json) }
  }

  async structure(text: string, schema: ZodType, opts: { system: string; feedback?: string; signal?: AbortSignal }) {
    const instruction =
      'Converte a informação abaixo num objeto que respeite exatamente o esquema da ferramenta "guardar_dados". ' +
      'Usa apenas factos presentes no texto; se um dado não existir, omite-o (campos opcionais) ou usa um valor vazio. ' +
      'Valores monetários em número (sem símbolo).' +
      (opts.feedback ? `\n\nA tentativa anterior falhou na validação. Corrige estes erros:\n${opts.feedback}` : '')
    const inputSchema = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })
    const res = await this.request({
      max_tokens: 16000,
      system: opts.system,
      messages: [{ role: 'user', content: `${instruction}\n\n--- INFORMAÇÃO ---\n${text}` }],
      tools: [{ name: 'guardar_dados', description: 'Guarda os dados estruturados.', input_schema: { ...inputSchema, type: 'object' } }],
      tool_choice: { type: 'tool', name: 'guardar_dados' },
    }, opts.signal)
    const json = (await res.json()) as AnthropicResponse
    const tool = (json.content ?? []).find((b) => b.type === 'tool_use')
    if (tool?.input && typeof tool.input === 'object') return tool.input
    const out = extractText(json)
    try {
      return extractJson(out)
    } catch {
      throw new LLMError('invalid', 'JSON ilegível', out)
    }
  }

  async *chat(messages: ChatMsg[], opts: { system: string; useSearch: boolean; signal?: AbortSignal; onSources?: (s: Source[]) => void }) {
    const res = await this.request({
      max_tokens: 4096,
      stream: true,
      system: opts.system,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      ...(opts.useSearch ? { tools: [WEB_SEARCH_TOOL] } : {}),
    }, opts.signal)
    if (!res.body) throw new LLMError('network')
    const fontes = new Map<string, Source>()
    const add = (url?: string, title?: string) => { if (url && !fontes.has(url)) fontes.set(url, { title: title ?? url, url, site: title ?? url }) }
    try {
      for await (const ev of parseSse(res.body)) {
        const e = ev as { type?: string; delta?: { type?: string; text?: string; citation?: { url?: string; title?: string } }; error?: { type?: string }; content_block?: { type?: string; content?: { url?: string; title?: string }[] } }
        if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta' && e.delta.text) yield e.delta.text
        if (e.type === 'content_block_delta' && e.delta?.type === 'citations_delta') add(e.delta.citation?.url, e.delta.citation?.title)
        if (e.type === 'content_block_start' && e.content_block?.type === 'web_search_tool_result' && Array.isArray(e.content_block.content)) e.content_block.content.forEach((c) => add(c.url, c.title))
        if (e.type === 'error') throw new LLMError(e.error?.type === 'overloaded_error' ? 'overloaded' : 'invalid')
      }
    } finally {
      if (fontes.size) opts.onSources?.([...fontes.values()])
    }
  }
}

/** Lê um fluxo Server-Sent Events e devolve cada objeto JSON de `data:`. */
async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (value) buf += dec.decode(value, { stream: !done })
    let idx: number
    while ((idx = buf.search(/\r?\n\r?\n/)) !== -1) {
      const event = buf.slice(0, idx)
      buf = buf.slice(idx).replace(/^\r?\n\r?\n/, '')
      const data = event.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('')
      if (data) {
        try { yield JSON.parse(data) } catch { /* ignora fragmentos inválidos */ }
      }
    }
    if (done) break
  }
}
