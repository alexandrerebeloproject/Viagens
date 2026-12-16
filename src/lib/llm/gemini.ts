import type { ZodType } from 'zod'
import type { Source } from '../types'
import { LLMError, errorFromStatus } from './errors'
import { extractJson } from './jsonRepair'
import type { ChatMsg, LLMProvider } from './provider'
import { toGeminiSchema } from './schemaConvert'
import { registarLimite, registarUso, type UsageMetadata } from '../usage'

const BASE = 'https://generativelanguage.googleapis.com/v1beta'

export interface GeminiOptions {
  apiKey: string
  model: string
  timeoutMs?: number
  /** Pesquisa na web (Google Search grounding). Por omissão ligada. */
  useSearch?: boolean
  /** Esperas entre tentativas em erros 5xx (ms). */
  retryDelaysMs?: number[]
}

interface GroundingChunk { web?: { uri?: string; title?: string } }
interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] }
    groundingMetadata?: { groundingChunks?: GroundingChunk[] }
    finishReason?: string
  }[]
  promptFeedback?: { blockReason?: string }
  usageMetadata?: UsageMetadata
}

export function extractText(r: GeminiResponse): string {
  const parts = r.candidates?.[0]?.content?.parts ?? []
  return parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('')
}

export function extractSources(r: GeminiResponse): Source[] {
  const chunks = r.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []
  const seen = new Set<string>()
  const out: Source[] = []
  for (const c of chunks) {
    const url = c.web?.uri
    if (!url || seen.has(url)) continue
    seen.add(url)
    const title = c.web?.title ?? url
    out.push({ title, url, site: title })
  }
  return out
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export class GeminiProvider implements LLMProvider {
  constructor(private o: GeminiOptions) {}

  private async request(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
    const delays = this.o.retryDelaysMs ?? [2000, 5000]
    for (let attempt = 0; ; attempt++) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort('timeout'), this.o.timeoutMs ?? 120000)
      const onAbort = () => ctrl.abort('cancelled')
      signal?.addEventListener('abort', onAbort)
      try {
        const res = await fetch(`${BASE}/models/${encodeURIComponent(this.o.model)}:${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.o.apiKey.trim() },
          body: JSON.stringify(body),
          signal: ctrl.signal,
        })
        if (res.ok) return res
        const err = errorFromStatus(res.status, await res.text().catch(() => ''))
        if (err.kind === 'overloaded' && attempt < delays.length) {
          await sleep(delays[attempt])
          continue
        }
        if (err.kind === 'quota') void registarLimite(err.message)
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

  private checkBlocked(r: GeminiResponse) {
    if (r.promptFeedback?.blockReason) throw new LLMError('blocked', r.promptFeedback.blockReason)
  }

  async research(prompt: string, opts: { system: string; signal?: AbortSignal }) {
    const search = this.o.useSearch !== false
    const aviso = search ? '' : 'NOTA: não tens acesso à web neste pedido. Responde com o teu conhecimento, indica claramente que preços e horários podem estar desatualizados e não inventes dados que não conheças.\n\n'
    const res = await this.request(
      'generateContent',
      {
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: 'user', parts: [{ text: aviso + prompt }] }],
        ...(search ? { tools: [{ googleSearch: {} }] } : {}),
      },
      opts.signal,
    )
    const json = (await res.json()) as GeminiResponse
    void registarUso({ model: this.o.model, pesquisa: search, usage: json.usageMetadata })
    this.checkBlocked(json)
    const text = extractText(json)
    if (!text.trim()) throw new LLMError('invalid', 'resposta vazia')
    return { text, sources: extractSources(json) }
  }

  async structure(text: string, schema: ZodType, opts: { system: string; feedback?: string; signal?: AbortSignal }) {
    const instruction =
      'Converte a informação abaixo num JSON que respeite exatamente o esquema. ' +
      'Usa apenas factos presentes no texto; se um dado não existir, omite-o (campos opcionais) ou usa um valor vazio. ' +
      'Valores monetários em número (sem símbolo).' +
      (opts.feedback ? `\n\nA tentativa anterior falhou na validação. Corrige estes erros:\n${opts.feedback}` : '')
    const jsonSchema = toGeminiSchema(schema)
    const call = (generationConfig: object, extra = '') =>
      this.request(
        'generateContent',
        {
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: [{ role: 'user', parts: [{ text: `${instruction}${extra}\n\n--- INFORMAÇÃO ---\n${text}` }] }],
          generationConfig,
        },
        opts.signal,
      )
    let res: Response
    try {
      res = await call({ responseMimeType: 'application/json', responseSchema: jsonSchema })
    } catch (e) {
      // Esquemas muito complexos podem ser recusados (HTTP 400): repete só com JSON mode e o esquema no prompt.
      if (!(e instanceof LLMError && e.kind === 'invalid' && /HTTP 400/.test(e.message))) throw e
      res = await call({ responseMimeType: 'application/json' }, `\n\nESQUEMA JSON (obrigatório):\n${JSON.stringify(jsonSchema)}`)
    }
    const json = (await res.json()) as GeminiResponse
    void registarUso({ model: this.o.model, pesquisa: false, usage: json.usageMetadata })
    this.checkBlocked(json)
    const out = extractText(json)
    try {
      return extractJson(out)
    } catch {
      throw new LLMError('invalid', 'JSON ilegível', out)
    }
  }

  async *chat(messages: ChatMsg[], opts: { system: string; useSearch: boolean; signal?: AbortSignal; onSources?: (s: Source[]) => void }) {
    const res = await this.request(
      'streamGenerateContent?alt=sse',
      {
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
        ...(opts.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
      opts.signal,
    )
    if (!res.body) throw new LLMError('network')
    let usage: UsageMetadata | undefined
    const fontes = new Map<string, Source>()
    try {
      for await (const chunk of parseSse(res.body)) {
        const c = chunk as GeminiResponse
        if (c.usageMetadata) usage = c.usageMetadata
        extractSources(c).forEach((f) => fontes.set(f.url, f))
        const t = extractText(c)
        if (t) yield t
      }
    } finally {
      void registarUso({ model: this.o.model, pesquisa: opts.useSearch, usage })
      if (fontes.size) opts.onSources?.([...fontes.values()])
    }
  }
}

/** Lê um fluxo Server-Sent Events e devolve cada objeto JSON de `data:`. */
export async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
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
      if (data && data !== '[DONE]') {
        try { yield JSON.parse(data) } catch { /* ignora fragmentos inválidos */ }
      }
    }
    if (done) break
  }
}
