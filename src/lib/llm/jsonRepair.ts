/** Extrai e repara JSON devolvido por um LLM (cercas ```json, texto à volta, vírgulas finais, truncagem). */
export function extractJson(text: string): unknown {
  let s = text.trim()
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) s = fence[1].trim()
  const start = s.search(/[{[]/)
  if (start === -1) throw new Error('Sem JSON na resposta.')
  s = s.slice(start)

  try {
    return JSON.parse(s)
  } catch {
    /* continua para reparação */
  }
  const end = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'))
  const candidates = [s, s.slice(0, end + 1)]
  for (const c of candidates) {
    const fixed = repair(c)
    try {
      return JSON.parse(fixed)
    } catch {
      /* tenta o seguinte */
    }
  }
  throw new Error('JSON inválido que não foi possível reparar.')
}

function repair(src: string): string {
  // remove vírgulas finais antes de } ou ]
  let s = src.replace(/,\s*([}\]])/g, '$1')
  // fecha strings, objetos e arrays por terminar (resposta truncada)
  const stack: string[] = []
  let inStr = false
  let esc = false
  for (const ch of s) {
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') inStr = true
    else if (ch === '{') stack.push('}')
    else if (ch === '[') stack.push(']')
    else if (ch === '}' || ch === ']') stack.pop()
  }
  if (inStr) s += '"'
  s = s.replace(/[,:]\s*$/, (m) => (m.trim() === ':' ? ': null' : ''))
  s = s.replace(/,\s*$/, '')
  return s + stack.reverse().join('')
}
