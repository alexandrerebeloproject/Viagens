const PARASITAS = new Set(['the', 'del', 'della', 'delle', 'dei', 'dos', 'das', 'para', 'com', 'visita', 'bilhete', 'bilhetes', 'reserva', 'aula', 'tour', 'hora', 'marcada'])

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const tokens = (s: string) => new Set(norm(s).split(' ').filter((w) => w.length > 2 && !PARASITAS.has(w)))

/** Duas descrições falam da mesma coisa? (≥ 60 % das palavras da mais curta em comum, e pelo menos 2 quando possível). */
export function mesmaCoisa(a: string, b: string): boolean {
  if (norm(a) && norm(a) === norm(b)) return true
  const ta = tokens(a), tb = tokens(b)
  const menor = Math.min(ta.size, tb.size)
  if (!menor) return false
  const comum = [...ta].filter((w) => tb.has(w)).length
  return comum >= Math.min(2, menor) && comum / menor >= 0.6
}
