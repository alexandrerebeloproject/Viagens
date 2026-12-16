import { newId } from './db'
import type { ConciergeData } from './schemas/concierge'
import type { OverviewData } from './schemas/overview'
import type { Booking, ChecklistItem, Contact, Trip } from './types'

const ISO = /^\d{4}-\d{2}-\d{2}$/
const norm = (s: string) => s.trim().toLowerCase()

/** Itens da checklist do concierge que ainda não existem (por texto), com ids novos. */
export function checklistNova(trip: Trip, c: ConciergeData): ChecklistItem[] {
  const existentes = new Set(trip.checklist.map((x) => norm(x.texto)))
  const itens: ChecklistItem[] = [
    ...c.checklist.map((x) => ({ id: newId(), categoria: x.categoria, texto: x.texto, feito: false, prazo: x.prazo && ISO.test(x.prazo) ? x.prazo : undefined })),
    ...c.documentosLembrete.map((d) => ({ id: newId(), categoria: 'documentos' as const, texto: `${d.documento} (${d.prazo})`, feito: false })),
  ]
  return itens.filter((x) => { const k = norm(x.texto); if (existentes.has(k)) return false; existentes.add(k); return true })
}

/** Documentos do Planeador que ainda não estão na checklist. */
export function documentosDoPlaneador(trip: Trip): ChecklistItem[] {
  const ov = trip.modules.overview?.data as OverviewData | undefined
  const existentes = new Set(trip.checklist.map((x) => norm(x.texto)))
  return (ov?.documentacao?.itens ?? []).filter((t) => !existentes.has(norm(t))).map((t) => ({ id: newId(), categoria: 'documentos' as const, texto: t, feito: false }))
}

/** Reservas sugeridas → Booking «por reservar» (sem duplicar descrições). */
export function reservasNovas(trip: Trip, c: ConciergeData): Booking[] {
  const existentes = new Set(trip.bookings.map((b) => norm(b.descricao)))
  const out: Booking[] = []
  for (const r of c.reservasSugeridas) {
    const k = norm(r.descricao)
    if (existentes.has(k)) continue
    existentes.add(k)
    out.push({
      id: newId(), tipo: r.tipo, descricao: r.descricao,
      data: ISO.test(r.quandoReservar) ? r.quandoReservar : trip.dataInicio ?? '',
      estado: 'por_reservar', link: r.link?.startsWith('https://') ? r.link : undefined, notas: ISO.test(r.quandoReservar) ? undefined : `Reservar: ${r.quandoReservar}`,
    })
  }
  return out
}

export function contactosNovos(trip: Trip, c: ConciergeData): Contact[] {
  const existentes = new Set((trip.contactos ?? []).map((x) => norm(x.nome)))
  return c.contactosUteis.filter((x) => !existentes.has(norm(x.nome))).map((x) => ({ id: newId(), nome: x.nome, telefone: x.telefone, nota: x.nota }))
}
