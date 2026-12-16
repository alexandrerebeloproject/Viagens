const BASE = 'https://generativelanguage.googleapis.com/v1beta'
const TIMEOUT_MS = 15000
const TIMEOUT_MSG = 'Sem resposta do Google em 15 s. Uma extensão (bloqueador de anúncios) ou a rede pode estar a bloquear generativelanguage.googleapis.com. Experimenta uma janela anónima.'

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: ctrl.signal })
  } finally {
    clearTimeout(t)
  }
}

function networkMessage(e: unknown) {
  return (e as Error)?.name === 'AbortError' ? TIMEOUT_MSG : 'Pedido bloqueado ou sem ligação à rede. Experimenta uma janela anónima (extensões desativadas).'
}

/** Lista os modelos que a chave pode usar para gerar texto (nomes devolvidos pela própria API). */
export function parseModelList(json: unknown): string[] {
  const models = (json as { models?: { name?: string; supportedGenerationMethods?: string[] }[] })?.models ?? []
  return models
    .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name!.replace(/^models\//, ''))
    .filter((n) => /^gemini-/.test(n))
    .sort()
}

export async function listGeminiModels(apiKey: string): Promise<{ ok: boolean; models: string[]; message: string }> {
  if (!apiKey.trim()) return { ok: false, models: [], message: 'Introduz primeiro a chave de API.' }
  try {
    const r = await fetchWithTimeout(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': apiKey.trim() } })
    if (!r.ok) return { ok: false, models: [], message: describeStatus(r.status) }
    const models = parseModelList(await r.json())
    return { ok: true, models, message: `${models.length} modelo(s) disponível(eis).` }
  } catch (e) {
    return { ok: false, models: [], message: networkMessage(e) }
  }
}

function describeStatus(status: number) {
  if (status === 400 || status === 401 || status === 403) return 'Chave inválida ou sem permissões.'
  if (status === 404) return 'Modelo não encontrado. Carrega a lista de modelos e escolhe um.'
  if (status === 429) return 'Limite gratuito atingido. Tenta mais tarde.'
  return `Erro ${status} do serviço.`
}

/** Teste simples de ligação (o motor LLM completo é a Fase 2). */
export async function testGeminiConnection(apiKey: string, model: string): Promise<{ ok: boolean; message: string }> {
  if (!apiKey.trim()) return { ok: false, message: 'Introduz primeiro a chave de API.' }
  try {
    const r = await fetchWithTimeout(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey.trim() },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Responde apenas: ok' }] }] }),
    })
    if (r.ok) return { ok: true, message: 'Ligação bem-sucedida.' }
    return { ok: false, message: describeStatus(r.status) }
  } catch (e) {
    return { ok: false, message: networkMessage(e) }
  }
}
