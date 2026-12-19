import type { ItineraryData } from '../schemas/itinerary'
import type { Booking, Trip } from '../types'
import { dataDoDia, parseHora } from '../itineraryView'

/** Escapa texto segundo a RFC 5545. */
export function escapeIcs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/[;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n')
}

/** Dobra linhas a 75 octetos (RFC 5545), sem partir caracteres multi-byte. */
export function foldLine(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let cur = ''
  let bytes = 0
  const limit = () => (out.length === 0 ? 75 : 74) // linhas seguintes começam com 1 espaço
  for (const ch of line) {
    const n = enc.encode(ch).length
    if (bytes + n > limit()) { out.push(cur); cur = ''; bytes = 0 }
    cur += ch
    bytes += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

const ymdhms = (iso: string, mins: number) => {
  const h = Math.floor(mins / 60) % 24
  const m = mins % 60
  return `${iso.replace(/-/g, '')}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`
}

export interface IcsInput { tripId: string; titulo: string; dataInicio?: string; itinerario?: ItineraryData; reservas?: Booking[]; agora?: Date }

/** Gera um .ics com um evento por bloco (hora local do destino, "flutuante"). */
export function buildIcs({ tripId, titulo, dataInicio, itinerario, reservas = [], agora = new Date() }: IcsInput): string {
  const stamp = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Viagens//Planeador//PT', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${escapeIcs(titulo)}`]
  for (const dia of itinerario?.dias ?? []) {
    const data = dataDoDia(dataInicio, dia.numero)
    if (!data) continue
    dia.blocos.forEach((b, i) => {
      const ini = parseHora(b.hora)
      if (ini === undefined) return
      const fim = Math.min(ini + Math.max(b.duracaoMin, 15), 24 * 60 - 1)
      const desc = [
        `Dia ${dia.numero}: ${dia.tema}`,
        b.deslocacaoAnterior.minutos ? `Deslocação: ${b.deslocacaoAnterior.minutos} min (${b.deslocacaoAnterior.modo})` : '',
        b.custo ? `Custo estimado: ${b.custo.min}–${b.custo.max} ${b.custo.moeda}` : '',
        b.dicaFila ? `Dica: ${b.dicaFila}` : '',
        b.reservaNecessaria ? 'Reserva necessária' : '',
        b.linkReserva ?? '',
      ].filter(Boolean).join('\n')
      lines.push(
        'BEGIN:VEVENT',
        `UID:${tripId}-d${dia.numero}-b${i}@viagens`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${ymdhms(data, ini)}`,
        `DTEND:${ymdhms(data, fim)}`,
        `SUMMARY:${escapeIcs(b.atividade)}`,
        ...(b.local.nome || b.local.morada ? [`LOCATION:${escapeIcs([b.local.nome, b.local.morada].filter(Boolean).join(', '))}`] : []),
        `DESCRIPTION:${escapeIcs(desc)}`,
        'END:VEVENT',
      )
    })
  }
  for (const r of reservas) {
    if (r.estado === 'cancelado' || !/^\d{4}-\d{2}-\d{2}$/.test(r.data)) continue
    const ini = r.hora ? parseHora(r.hora) : undefined
    const desc = [`Estado: ${r.estado.replace('_', ' ')}`, r.referencia && `Referência: ${r.referencia}`, r.preco != null && `Preço: ${r.preco} ${r.moeda ?? ''}`.trim(), r.link, r.notas].filter(Boolean).join('\n')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${tripId}-r${r.id}@viagens`,
      `DTSTAMP:${stamp}`,
      ...(ini === undefined
        ? [`DTSTART;VALUE=DATE:${r.data.replace(/-/g, '')}`]
        : [`DTSTART:${ymdhms(r.data, ini)}`, `DTEND:${ymdhms(r.data, Math.min(ini + 60, 24 * 60 - 1))}`]),
      `SUMMARY:${escapeIcs(`[${r.tipo}] ${r.descricao}`)}`,
      `DESCRIPTION:${escapeIcs(desc)}`,
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** É um voo? (para o lembrete de check-in online). */
export const eVoo = (titulo: string, categoria: string) => categoria === 'transporte' && /\b(voo|avião|aviao|flight|ryanair|easyjet|tap|vueling|iberia|lufthansa|wizz)\b/i.test(titulo)

/** Calendário do plano final com alarmes: cada item com data, o check-in online dos voos (24 h antes) e o último dia para cancelar sem custos. */
export function buildIcsPlano(trip: Trip, agora = new Date()): string {
  const stamp = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Viagens//Plano//PT', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${escapeIcs(trip.titulo)}`]
  const alarme = (trigger: string, texto: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${trigger}`, `DESCRIPTION:${escapeIcs(texto)}`, 'END:VALARM']
  for (const i of trip.planoFinal?.itens ?? []) {
    if (i.data && /^\d{4}-\d{2}-\d{2}$/.test(i.data)) {
      const ini = i.hora ? parseHora(i.hora) : undefined
      const voo = eVoo(i.titulo, i.categoria)
      lines.push(
        'BEGIN:VEVENT', `UID:${trip.id}-p${i.id}@viagens`, `DTSTAMP:${stamp}`,
        ...(ini === undefined ? [`DTSTART;VALUE=DATE:${i.data.replace(/-/g, '')}`] : [`DTSTART:${ymdhms(i.data, ini)}`, `DTEND:${ymdhms(i.data, Math.min(ini + 60, 24 * 60 - 1))}`]),
        `SUMMARY:${escapeIcs(i.titulo)}`,
        ...(i.local ? [`LOCATION:${escapeIcs(i.local)}`] : []),
        `DESCRIPTION:${escapeIcs([i.referencia && `Reserva: ${i.referencia}`, i.link, i.notas].filter(Boolean).join('\n'))}`,
        ...(voo ? alarme('-PT24H', `Check-in online: ${i.titulo}`) : alarme('-PT2H', i.titulo)),
        'END:VEVENT',
      )
    }
    if (i.cancelarAte && /^\d{4}-\d{2}-\d{2}$/.test(i.cancelarAte)) {
      lines.push(
        'BEGIN:VEVENT', `UID:${trip.id}-c${i.id}@viagens`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${i.cancelarAte.replace(/-/g, '')}`,
        `SUMMARY:${escapeIcs(`Último dia para cancelar sem custos: ${i.titulo}`)}`,
        ...alarme('-P1D', `Amanhã termina o cancelamento gratuito de ${i.titulo}`),
        'END:VEVENT',
      )
    }
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
