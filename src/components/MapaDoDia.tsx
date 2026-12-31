import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Navigation } from 'lucide-react'
import { Card } from './ui/Card'
import { Map } from './Lazy'
import type { MapMarker } from './MapView'
import { db } from '@/lib/db'
import { mapsIrUrl } from '@/lib/deeplinks'
import { dataDoDia } from '@/lib/itineraryView'
import { formatDate } from '@/lib/format'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const diasDe = (t: Trip) => ((t.modules.itinerary?.data as ItineraryData | undefined)?.dias ?? []).map((d) => ({ ...d, chave: `${t.id}-${d.numero}`, data: dataDoDia(t.dataInicio, d.numero), cidade: t.destino }))

/** Percurso do dia, por ordem, com botão «Ir» para o Google Maps. Num roteiro junta os dias de todas as cidades. */
export default function MapaDoDia({ trip }: { trip: Trip }) {
  const filhas = useLiveQuery(() => (trip.etapas ? db.trips.bulkGet(trip.etapas.map((e) => e.tripId)) : []), [trip])
  const dias = useMemo(() => (trip.etapas ? (filhas ?? []).flatMap((f) => (f ? diasDe(f) : [])) : diasDe(trip)), [trip, filhas])
  const [escolhido, setEscolhido] = useState<string>()
  const [hoje] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const dia = dias.find((d) => d.chave === escolhido) ?? dias.find((d) => d.data === hoje) ?? dias[0]
  const marcadores = useMemo<MapMarker[]>(() => (dia?.blocos ?? []).flatMap((b, i) => (b.local.lat != null && b.local.lon != null ? [{ id: `d-${i}`, lat: b.local.lat, lon: b.local.lon, label: b.atividade, kind: 'atracao' as const, number: i + 1 }] : [])), [dia])
  if (!dia) return null
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{dia.data === hoje ? 'O percurso de hoje' : 'Percurso por dia'}</h2>
      <div role="tablist" aria-label="Dia do percurso" className="flex flex-wrap gap-2">
        {dias.map((d, i) => <button key={d.chave} type="button" role="tab" aria-selected={d.chave === dia.chave} onClick={() => setEscolhido(d.chave)} className={cn('rounded-full px-3 py-1 text-sm', d.chave === dia.chave ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700')}>{d.data === hoje ? 'Hoje' : `Dia ${i + 1}`}</button>)}
      </div>
      <p className="text-sm text-slate-500">{dia.cidade}: {dia.tema}{dia.data ? ` · ${formatDate(dia.data)}` : ''}</p>
      <ol className="space-y-2">
        {dia.blocos.map((b, i) => (
          <li key={i} className="flex items-center justify-between gap-3 text-sm">
            <span><span className="mr-2 font-mono">{b.hora}</span><strong>{i + 1}.</strong> {b.atividade}</span>
            <a href={mapsIrUrl([b.local.nome || b.atividade, b.local.morada || dia.cidade].filter(Boolean).join(', '))} target="_blank" rel="noopener noreferrer" aria-label={`Ir para ${b.atividade}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:border-gold dark:border-slate-600"><Navigation size={14} />Ir</a>
          </li>
        ))}
      </ol>
      {marcadores.length > 0 && <Map markers={marcadores} route height={320} />}
    </Card>
  )
}
