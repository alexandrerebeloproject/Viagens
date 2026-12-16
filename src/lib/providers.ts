import type { Provider, Settings } from './types'

export const FORNECEDORES: Record<Provider, { label: string; modeloPorOmissao: string; sugeridos: string[]; chaveUrl: string }> = {
  gemini: {
    label: 'Google Gemini (nível gratuito)',
    modeloPorOmissao: 'gemini-flash-latest',
    sugeridos: ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-pro-latest'],
    chaveUrl: 'aistudio.google.com → Get API key',
  },
  anthropic: {
    label: 'Anthropic Claude (pago, opcional)',
    modeloPorOmissao: 'claude-sonnet-5-5',
    sugeridos: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'],
    chaveUrl: 'console.anthropic.com → API keys (requer crédito)',
  },
}

/** Mudança de fornecedor: guarda a chave/modelo do atual e repõe os do novo (ou os valores por omissão). */
export function trocarFornecedor(s: Pick<Settings, 'provider' | 'apiKey' | 'model' | 'guardados'>, novo: Provider): Partial<Settings> {
  if (novo === s.provider) return {}
  const guardados = { ...s.guardados, [s.provider]: { apiKey: s.apiKey, model: s.model } }
  const alvo = guardados[novo]
  return { provider: novo, guardados, apiKey: alvo?.apiKey ?? '', model: alvo?.model || FORNECEDORES[novo].modeloPorOmissao }
}
