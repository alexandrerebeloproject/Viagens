import type { Settings } from '../types'
import { AnthropicProvider } from './anthropic'
import { GeminiProvider } from './gemini'
import { LLMError } from './errors'
import type { LLMProvider } from './provider'

export function createProvider(settings: Pick<Settings, 'provider' | 'apiKey' | 'model'> & Partial<Pick<Settings, 'pesquisaWeb'>>): LLMProvider {
  if (!settings.apiKey.trim()) throw new LLMError('auth', 'chave em falta')
  if (settings.provider === 'gemini') return new GeminiProvider({ apiKey: settings.apiKey, model: settings.model, useSearch: settings.pesquisaWeb !== false })
  if (settings.provider === 'anthropic') return new AnthropicProvider({ apiKey: settings.apiKey, model: settings.model, useSearch: settings.pesquisaWeb !== false })
  throw new Error('Fornecedor desconhecido.')
}
