import type { ZodType } from 'zod'
import type { Source } from '../types'

export interface ChatMsg { role: 'user' | 'assistant'; content: string }

export interface LLMProvider {
  /** Passo 1: pesquisa na web (grounded). Devolve texto livre + fontes citadas. */
  research(prompt: string, opts: { system: string; signal?: AbortSignal }): Promise<{ text: string; sources: Source[] }>
  /** Passo 2: converte texto em JSON que respeita o esquema. Devolve JSON por validar. */
  structure(text: string, schema: ZodType, opts: { system: string; feedback?: string; signal?: AbortSignal }): Promise<unknown>
  /** Chat em streaming, opcionalmente com pesquisa na web. */
  chat(messages: ChatMsg[], opts: { system: string; useSearch: boolean; signal?: AbortSignal; onSources?: (s: Source[]) => void }): AsyncIterable<string>
}
