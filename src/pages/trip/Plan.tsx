import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Section } from '@/components/Section'
import { Map } from '@/components/Lazy'
import type { MapMarker } from '@/components/MapView'
import { Card } from '@/components/ui/Card'
import { dataDoDia } from '@/lib/itineraryView'
import { mapsDirectionsUrl } from '@/lib/deeplinks'
import { formatDate, daysUntil } from '@/lib/format'
import type { ConciergeData } from '@/lib/schemas/concierge'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const hojeIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Dia do itinerário que corresponde a «hoje» (ou o primeiro, se a viagem ainda não começou/já acabou). */
export function diaDeHoje(trip: Trip, it: ItineraryData, hoje = hojeIso()): number {
  const i = it.dias.findIndex((d) => dataDoDia(trip.dataInicio, d.numero) === hoje)
  return i >= 0 ? it.dias[i].numero : it.dias[0]?.numero ?? 1
}

/** Vista de consulta para usar na viagem: só lê dados guardados no dispositivo, por isso funciona offline. */
export default function Plan({ trip }: { trip: Trip }) {
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  const co = trip.modules.concierge?.data as ConciergeData | undefined
  const [escolhido, setEscolhido] = useState<number | undefined>()
  const [agora] = useState(() => new Date())
  const hoje = hojeIso(agora)
  const amanha = hojeIso(new Date(agora.getTime() + 86400000))
  const numero = escolhido ?? (it ? diaDeHoje(trip, it, hoje) : 1)
  const dia = it?.dias.find((d) => d.numero === numero)
  const dataDia = dataDoDia(trip.dataInicio, numero)
  const reservasDoDia = trip.bookings.filter((b) => dataDia && b.data === dataDia && b.estado !== 'cancelado')
  const marcadores = useMemo<MapMarker[]>(() => (dia?.blocos ?? []).flatMap((b, i) => (b.local.lat != null && b.local.lon != null ? [{ id: `p-${i}`, lat: b.local.lat, lon: b.local.lon, label: b.atividade, kind: 'atracao' as const, number: i + 1 }] : [])), [dia])
  const faltam = daysUntil(trip.dataInicio, agora)

  if (!it) return <Card><p className="text-sm">Ainda não há itinerário. Gera-o no separador <Link className="text-sky-700 dark:text-sky-400 underline" to="../itinerario">Itinerário</Link> ou usa <Link className="text-sky-700 dark:text-sky-400 underline" to="../concierge">Planear tudo</Link>.</p></Card>

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Plano de viagem</h2>
        <p className="text-sm text-slate-500">{trip.origem} → {trip.destino}{faltam != null && faltam > 0 ? ` · faltam ${faltam} dias` : ''} · disponível sem ligação à internet (só os mapas precisam de rede para mostrar o fundo).</p>
      </div>
      <div role="tablist" aria-label="Dia" className="flex flex-wrap gap-2">
        {it.dias.map((d) => {
          const data = dataDoDia(trip.dataInicio, d.numero)
          const etiqueta = data === hoje ? 'Hoje' : data && data === amanha ? 'Amanhã' : `Dia ${d.numero}`
          return <button key={d.numero} role="tab" aria-selected={d.numero === numero} onClick={() => setEscolhido(d.numero)} className={cn('rounded-full px-3 py-1 text-sm', d.numero === numero ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700')}>{etiqueta}</button>
        })}
      </div>
      {dia && (
        <>
          <Section title={`Dia ${dia.numero}: ${dia.tema}${dataDia ? ` · ${formatDate(dataDia)}` : ''}`}>
            <ol className="space-y-3">
              {dia.blocos.map((b, i) => (
                <li key={i} className="text-sm">
                  <p className="text-base font-medium"><span className="tabular-nums">{b.hora}</span> · {b.atividade}</p>
                  <p className="text-xs text-slate-500">{b.local.nome}{b.local.morada ? `, ${b.local.morada}` : ''} · {b.duracaoMin} min{b.reservaNecessaria ? ' · reserva necessária' : ''}</p>
                  {b.dicaFila && <p className="text-xs">💡 {b.dicaFila}</p>}
                  {i > 0 && <a className="text-xs text-sky-700 dark:text-sky-400 underline" target="_blank" rel="noopener noreferrer" href={mapsDirectionsUrl(dia.blocos[i - 1].local.nome || dia.blocos[i - 1].atividade, b.local.nome || b.atividade, b.deslocacaoAnterior.modo === 'a pé' ? 'walking' : 'transit')}>Como chegar ({b.deslocacaoAnterior.minutos} min)</a>}
                </li>
              ))}
            </ol>
          </Section>
          {reservasDoDia.length > 0 && (
            <Section title="Reservas deste dia"><ul className="space-y-1 text-sm">{reservasDoDia.map((r) => <li key={r.id}><strong>{r.hora ?? ''}</strong> {r.descricao}{r.referencia && <span className="text-slate-500"> · ref. {r.referencia}</span>} <span className="text-xs text-slate-500">({r.estado.replace('_', ' ')})</span></li>)}</ul></Section>
          )}
          {dia.planoChuva.length > 0 && <Section title="Se chover"><ul className="list-disc pl-5 text-sm">{dia.planoChuva.map((p) => <li key={p}>{p}</li>)}</ul></Section>}
          {marcadores.length > 0 && <Section title="Mapa do dia"><Map markers={marcadores} route /></Section>}
        </>
      )}

      {(trip.contactos?.length ?? 0) > 0 && (
        <Section title="Contactos"><ul className="space-y-1 text-sm">{trip.contactos!.map((c) => <li key={c.id}><strong>{c.nome}</strong>{c.telefone && <> · <a className="text-sky-700 dark:text-sky-400 underline" href={`tel:${c.telefone.replace(/[^\d+]/g, '')}`}>{c.telefone}</a></>}{c.nota && <span className="text-slate-500"> · {c.nota}</span>}</li>)}</ul></Section>
      )}
      {co && co.planosAlternativos.length > 0 && (
        <Section title="Plano B">
          <details><summary className="cursor-pointer text-sm">Ver o que fazer se algo correr mal</summary>
            <div className="mt-2 space-y-2 text-sm">{co.planosAlternativos.map((p) => <div key={p.cenario}><p className="font-medium">{p.cenario}</p><ul className="list-disc pl-5">{p.oQueFazer.map((x) => <li key={x}>{x}</li>)}</ul>{p.direitos && <p className="text-xs text-slate-500">Direitos: {p.direitos}</p>}</div>)}</div></details>
        </Section>
      )}
    </div>
  )
}
