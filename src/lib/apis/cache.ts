import { db } from '../db'

export const TTL = {
  hora: 3600_000,
  cambio: 12 * 3600_000,
  clima: 24 * 3600_000,
  geocode: 30 * 24 * 3600_000,
  pais: 30 * 24 * 3600_000,
} as const

/** Devolve o valor em cache (se não expirou) ou chama `fn` e guarda o resultado. */
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>, now = Date.now()): Promise<T> {
  const hit = await db.cache.get(key)
  if (hit && hit.expiresAt > now) return hit.value as T
  const value = await fn()
  await db.cache.put({ key, value, expiresAt: now + ttlMs })
  return value
}

export async function purgeExpiredCache(now = Date.now()) {
  await db.cache.where('expiresAt').below(now).delete()
}

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 15000)
  signal?.addEventListener('abort', () => ctrl.abort())
  try {
    const r = await fetch(url, { signal: ctrl.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status} em ${new URL(url).host}`)
    return (await r.json()) as T
  } finally {
    clearTimeout(t)
  }
}
