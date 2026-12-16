import type { Bloco, Dia, ItineraryData } from './schemas/itinerary'

export const MAX_DESLOCACAO_DIA_MIN = 90

/** "09:30" → minutos desde as 00:00 (undefined se inválido). */
export function parseHora(h: string): number | undefined {
  const m = /^(\d{1,2})[:h](\d{2})$/.exec(h.trim())
  if (!m) return undefined
  const mins = Number(m[1]) * 60 + Number(m[2])
  return Number(m[1]) < 24 && Number(m[2]) < 60 ? mins : undefined
}

export function formatHora(mins: number): string {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export const fimBloco = (b: Bloco): number | undefined => {
  const i = parseHora(b.hora)
  return i === undefined ? undefined : i + b.duracaoMin
}

/** Soma das deslocações do dia (a primeira, desde o hotel, também conta). */
export function deslocacaoTotalMin(d: Dia): number {
  return d.blocos.reduce((s, b) => s + (b.deslocacaoAnterior.minutos || 0), 0)
}

export const diaSobrecarregado = (d: Dia, limite = MAX_DESLOCACAO_DIA_MIN) => deslocacaoTotalMin(d) > limite

/** Atrasos até este valor (minutos) não contam como conflito: o itinerário é uma estimativa. */
export const TOLERANCIA_ATRASO_MIN = 5

export interface Conflito { tipo: 'sobreposicao' | 'hora_invalida' | 'noite'; mensagem: string; atrasoMin?: number }

/** Verifica se os horários do dia são coerentes (sem sobreposições nem horas inválidas). */
export function encontrarConflitos(d: Dia): Conflito[] {
  const out: Conflito[] = []
  for (let i = 0; i < d.blocos.length; i++) {
    const b = d.blocos[i]
    const ini = parseHora(b.hora)
    if (ini === undefined) { out.push({ tipo: 'hora_invalida', mensagem: `"${b.atividade}": hora inválida (${b.hora}).` }); continue }
    if (ini + b.duracaoMin > 24 * 60) out.push({ tipo: 'noite', mensagem: `"${b.atividade}" passa da meia-noite.` })
    const prev = d.blocos[i - 1]
    const fimPrev = prev ? fimBloco(prev) : undefined
    if (prev && fimPrev !== undefined) {
      const chegada = fimPrev + (b.deslocacaoAnterior.minutos || 0)
      if (chegada - ini > TOLERANCIA_ATRASO_MIN) {
        out.push({ tipo: 'sobreposicao', atrasoMin: chegada - ini, mensagem: `"${prev.atividade}" termina às ${formatHora(fimPrev)} e a deslocação (${b.deslocacaoAnterior.minutos} min) chega ${chegada - ini} min depois do início de "${b.atividade}" (${b.hora}).` })
      }
    }
  }
  return out
}

/** Hora sugerida para um novo bloco: logo após o último (com margem) ou 09:00. */
export function proximaHoraLivre(d: Dia, margemMin = 15): string {
  let fim: number | undefined
  for (const b of d.blocos) {
    const f = fimBloco(b)
    if (f !== undefined && (fim === undefined || f > fim)) fim = f
  }
  return formatHora(fim === undefined ? 9 * 60 : Math.min(fim + margemMin, 22 * 60))
}

export function ordenarBlocos(d: Dia): Dia {
  const blocos = [...d.blocos].sort((a, b) => (parseHora(a.hora) ?? 1e6) - (parseHora(b.hora) ?? 1e6))
  return { ...d, blocos }
}

/** Data (YYYY-MM-DD) do dia `numero` (1-based) de uma viagem que começa em `inicio`. */
export function dataDoDia(inicio: string | undefined, numero: number): string | undefined {
  if (!inicio) return undefined
  const [y, m, d] = inicio.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + numero - 1))
  return dt.toISOString().slice(0, 10)
}

export function custoTotalDias(it: ItineraryData): { min: number; max: number } {
  return it.dias.reduce((s, d) => ({ min: s.min + d.custoDia.min, max: s.max + d.custoDia.max }), { min: 0, max: 0 })
}
