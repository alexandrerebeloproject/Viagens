import { ANTHROPIC_BASE, ANTHROPIC_VERSION } from './llm/anthropic'

const TIMEOUT_MS = 15000
const headers = (apiKey: string) => ({
  'x-api-key': apiKey.trim(),
  'anthropic-version': ANTHROPIC_VERSION,
  'anthropic-dangerous-direct-browser-access': 'true',
  'Content-Type': 'application/json',
})

async function call(url: string, init: RequestInit): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try { return await fetch(url, { ...init, signal: ctrl.signal }) } finally { clearTimeout(t) }
}

const networkMessage = (e: unknown) => (e as Error)?.name === 'AbortError'
  ? 'Sem resposta da Anthropic em 15 s. Uma extensão ou a rede pode estar a bloquear api.anthropic.com.'
  : 'Pedido bloqueado ou sem ligação à rede. Experimenta uma janela anónima (extensões desativadas).'

function describeStatus(status: number) {
  if (status === 401 || status === 403) return 'Chave inválida ou sem permissões.'
  if (status === 404) return 'Modelo não encontrado. Carrega a lista de modelos e escolhe um.'
  if (status === 429) return 'Limite do serviço atingido. Tenta mais tarde.'
  if (status === 400) return 'Pedido recusado (verifica se a conta tem crédito).'
  return `Erro ${status} do serviço.`
}

export function parseAnthropicModels(json: unknown): string[] {
  const data = (json as { data?: { id?: string }[] })?.data ?? []
  return data.map((m) => m.id ?? '').filter((id) => /^claude-/.test(id)).sort()
}

export async function listAnthropicModels(apiKey: string): Promise<{ ok: boolean; models: string[]; message: string }> {
  if (!apiKey.trim()) return { ok: false, models: [], message: 'Introduz primeiro a chave de API.' }
  try {
    const r = await call(`${ANTHROPIC_BASE}/models?limit=100`, { headers: headers(apiKey) })
    if (!r.ok) return { ok: false, models: [], message: describeStatus(r.status) }
    const models = parseAnthropicModels(await r.json())
    return { ok: true, models, message: `${models.length} modelo(s) disponível(eis).` }
  } catch (e) {
    return { ok: false, models: [], message: networkMessage(e) }
  }
}

export async function testAnthropicConnection(apiKey: string, model: string): Promise<{ ok: boolean; message: string }> {
  if (!apiKey.trim()) return { ok: false, message: 'Introduz primeiro a chave de API.' }
  try {
    const r = await call(`${ANTHROPIC_BASE}/messages`, {
      method: 'POST', headers: headers(apiKey),
      body: JSON.stringify({ model, max_tokens: 16, messages: [{ role: 'user', content: 'Responde apenas: ok' }] }),
    })
    return r.ok ? { ok: true, message: 'Ligação bem-sucedida.' } : { ok: false, message: describeStatus(r.status) }
  } catch (e) {
    return { ok: false, message: networkMessage(e) }
  }
}
