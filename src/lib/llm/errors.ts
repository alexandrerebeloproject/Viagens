export type LLMErrorKind =
  | 'auth' | 'quota' | 'model' | 'overloaded' | 'network' | 'timeout' | 'blocked' | 'invalid' | 'cancelled'

const MESSAGES: Record<LLMErrorKind, string> = {
  auth: 'Chave de API inválida ou sem permissões. Verifica-a em Definições.',
  quota: 'Limite do serviço de IA atingido (quota ou ritmo de pedidos). Espera 1 minuto e tenta de novo (o limite diário repõe-se de madrugada). Se persistir, desliga a pesquisa web em Definições ou experimenta outro modelo.',
  model: 'Modelo não encontrado. Em Definições, carrega a lista de modelos e escolhe um.',
  overloaded: 'O serviço de IA está sobrecarregado. Tenta de novo dentro de instantes ou muda de modelo.',
  network: 'Sem ligação ao serviço de IA. Verifica a rede ou se uma extensão está a bloquear o pedido.',
  timeout: 'O serviço de IA demorou demasiado a responder. Tenta de novo.',
  blocked: 'O pedido foi bloqueado pelos filtros de segurança do modelo. Reformula o destino ou o pedido.',
  invalid: 'Não foi possível organizar a resposta em dados válidos. Tenta de novo.',
  cancelled: 'Operação cancelada.',
}

export class LLMError extends Error {
  kind: LLMErrorKind
  /** Texto bruto da pesquisa, para nunca perder o conteúdo quando a estruturação falha. */
  rawText?: string
  constructor(kind: LLMErrorKind, detail?: string, rawText?: string) {
    super(detail ? `${MESSAGES[kind]} (${detail})` : MESSAGES[kind])
    this.name = 'LLMError'
    this.kind = kind
    this.rawText = rawText
  }
}

/** Extrai o motivo legível de um erro JSON da API Google (ex.: qual a quota esgotada). */
export function googleErrorDetail(body: string): string | undefined {
  try {
    const j = JSON.parse(body) as { error?: { message?: string; details?: { retryDelay?: string }[] } }
    const msg = j.error?.message?.split('\n')[0]?.slice(0, 220)
    const retry = j.error?.details?.find((d) => d.retryDelay)?.retryDelay
    return [msg, retry ? `repetir em ${retry}` : ''].filter(Boolean).join(' — ') || undefined
  } catch {
    return undefined
  }
}

export function errorFromStatus(status: number, body = ''): LLMError {
  const lower = body.toLowerCase()
  if (status === 429) return new LLMError('quota', googleErrorDetail(body))
  if (status === 404) return new LLMError('model')
  if (status === 401 || status === 403) return new LLMError('auth')
  if (status === 400 && (lower.includes('api key') || lower.includes('api_key'))) return new LLMError('auth')
  if (status === 529 || status === 500 || status === 502 || status === 503 || status === 504) return new LLMError('overloaded', String(status))
  return new LLMError('invalid', `HTTP ${status}`)
}
