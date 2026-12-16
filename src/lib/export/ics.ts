import type { ItineraryData } from '../schemas/itinerary'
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

export interface IcsInput { tripId: string; titulo: string; dataInicio: string; itinerario: ItineraryData; agora?: Date }

/** Gera um .ics com um evento por bloco (hora local do destino, "flutuante"). */
export function buildIcs({ tripId, titulo, dataInicio, itinerario, agora = new Date() }: IcsInput): string {
  const stamp = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Viagens//Planeador//PT', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${escapeIcs(titulo)}`]
  for (const dia of itinerario.dias) {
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
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
