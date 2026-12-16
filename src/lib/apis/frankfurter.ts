import { TTL, cached, getJson } from './cache'

export type Rates = Record<string, number>

// A Frankfurter mudou de domínio; tentamos o atual e depois o antigo.
const HOSTS = ['https://api.frankfurter.dev/v1', 'https://api.frankfurter.app']

/** Taxas de câmbio com base em `base` (BCE). Cache de 12 h. */
export async function getRates(base: string): Promise<Rates> {
  return cached(`fx:${base}`, TTL.cambio, async () => {
    let lastErr: unknown
    for (const h of HOSTS) {
      try {
        const j = await getJson<{ rates: Rates }>(`${h}/latest?base=${encodeURIComponent(base)}`)
        return { ...j.rates, [base]: 1 }
      } catch (e) {
        lastErr = e
      }
    }
    throw lastErr
  })
}

/** Converte usando taxas já obtidas (função pura). */
export function convertWithRates(amount: number, from: string, to: string, ratesFromBase: Rates, base: string): number {
  if (from === to) return amount
  const rf = ratesFromBase[from]
  const rt = ratesFromBase[to]
  if (!rf || !rt) throw new Error(`Moeda não suportada: ${!rf ? from : to} (base ${base})`)
  return (amount / rf) * rt
}

export async function convert(amount: number, from: string, to: string): Promise<number> {
  if (from === to) return amount
  const rates = await getRates(from)
  return convertWithRates(amount, from, to, rates, from)
}
