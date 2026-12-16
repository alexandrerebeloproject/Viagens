import { TTL, cached, getJson } from './cache'

export interface DailyForecast { data: string; tMax: number; tMin: number; chuvaMm: number; codigo: number }
export interface MonthClimate { mes: number; tMax: number; tMin: number; chuvaMm: number; diasChuva: number }

interface Daily {
  time: string[]
  temperature_2m_max: (number | null)[]
  temperature_2m_min: (number | null)[]
  precipitation_sum: (number | null)[]
  weather_code?: (number | null)[]
}

/** Previsão a 16 dias (só se as datas estiverem nesse intervalo). */
export async function getForecast(lat: number, lon: number, start?: string, end?: string): Promise<DailyForecast[]> {
  const q = new URLSearchParams({
    latitude: lat.toFixed(3), longitude: lon.toFixed(3), timezone: 'auto',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code', forecast_days: '16',
  })
  const j = await cached(`forecast:${q}`, TTL.hora, () => getJson<{ daily: Daily }>(`https://api.open-meteo.com/v1/forecast?${q}`))
  const d = j.daily
  const out = d.time.map((data, i): DailyForecast => ({
    data, tMax: d.temperature_2m_max[i] ?? NaN, tMin: d.temperature_2m_min[i] ?? NaN,
    chuvaMm: d.precipitation_sum[i] ?? 0, codigo: d.weather_code?.[i] ?? 0,
  }))
  return out.filter((x) => (!start || x.data >= start) && (!end || x.data <= end))
}

/** Agrega valores diários em médias mensais (função pura). Precipitação = média mensal por ano. */
export function aggregateMonthly(d: Daily): MonthClimate[] {
  type Acc = { tMax: number[]; tMin: number[]; chuva: number; diasChuva: number; anos: Set<string> }
  const acc = new Map<number, Acc>()
  d.time.forEach((t, i) => {
    const m = Number(t.slice(5, 7))
    const e = acc.get(m) ?? { tMax: [], tMin: [], chuva: 0, diasChuva: 0, anos: new Set() }
    const hi = d.temperature_2m_max[i], lo = d.temperature_2m_min[i], p = d.precipitation_sum[i]
    if (hi != null) e.tMax.push(hi)
    if (lo != null) e.tMin.push(lo)
    if (p != null) { e.chuva += p; if (p >= 1) e.diasChuva++ }
    e.anos.add(t.slice(0, 4))
    acc.set(m, e)
  })
  const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN)
  const rnd = (n: number) => Math.round(n * 10) / 10
  return [...acc.entries()].sort((a, b) => a[0] - b[0]).map(([mes, e]) => ({
    mes, tMax: rnd(avg(e.tMax)), tMin: rnd(avg(e.tMin)),
    chuvaMm: rnd(e.chuva / e.anos.size), diasChuva: Math.round(e.diasChuva / e.anos.size),
  }))
}

/** Clima médio por mês, calculado a partir dos dados históricos do último ano completo. */
export async function getMonthlyClimate(lat: number, lon: number, now = new Date()): Promise<MonthClimate[]> {
  const year = now.getFullYear() - 1
  const q = new URLSearchParams({
    latitude: lat.toFixed(3), longitude: lon.toFixed(3), timezone: 'auto',
    start_date: `${year}-01-01`, end_date: `${year}-12-31`,
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
  })
  const j = await cached(`climate:${q}`, TTL.clima * 30, () => getJson<{ daily: Daily }>(`https://archive-api.open-meteo.com/v1/archive?${q}`))
  return aggregateMonthly(j.daily)
}
