const LOCALE = 'pt-PT'

export function formatMoney(v: number, moeda = 'EUR') {
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: moeda, maximumFractionDigits: 0 }).format(v)
}

export function formatDate(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }).format(d)
}

export function daysBetween(a?: string, b?: string): number | undefined {
  if (!a || !b) return undefined
  const ms = new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()
  return Math.round(ms / 86400000) + 1
}

export function daysUntil(iso?: string, now = new Date()): number | undefined {
  if (!iso) return undefined
  const start = new Date(iso + 'T00:00:00').getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.round((start - today) / 86400000)
}
