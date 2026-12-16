import type { Settings } from '../types'
import { GeminiProvider } from './gemini'
import { LLMError } from './errors'
import type { LLMProvider } from './provider'

export function createProvider(settings: Pick<Settings, 'provider' | 'apiKey' | 'model'>): LLMProvider {
  if (!settings.apiKey.trim()) throw new LLMError('auth', 'chave em falta')
  if (settings.provider === 'gemini') return new GeminiProvider({ apiKey: settings.apiKey, model: settings.model })
  throw new Error('Fornecedor ainda não suportado.')
}
