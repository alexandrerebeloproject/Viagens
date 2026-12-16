/** Teste simples de ligação ao Gemini (a implementação completa do motor LLM é a Fase 2). */
export async function testGeminiConnection(apiKey: string, model: string): Promise<{ ok: boolean; message: string }> {
  if (!apiKey.trim()) return { ok: false, message: 'Introduz primeiro a chave de API.' }
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey.trim() },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Responde apenas: ok' }] }] }),
      },
    )
    if (r.ok) return { ok: true, message: 'Ligação bem-sucedida.' }
    if (r.status === 400 || r.status === 401 || r.status === 403) return { ok: false, message: 'Chave inválida ou sem permissões.' }
    if (r.status === 404) return { ok: false, message: 'Modelo não encontrado. Confirma o nome do modelo.' }
    if (r.status === 429) return { ok: false, message: 'Limite gratuito atingido. Tenta mais tarde.' }
    return { ok: false, message: `Erro ${r.status} do serviço.` }
  } catch {
    return { ok: false, message: 'Sem ligação à rede.' }
  }
}
