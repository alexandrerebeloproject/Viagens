import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { getForecast } from '@/lib/apis/openMeteo'
import { sugerirBagagem, type TempoResumo } from '@/lib/bagagem'
import { newId, patchTrip } from '@/lib/db'
import { norm } from '@/lib/nomes'
import { numeroDeDias } from '@/lib/prompts/itinerary'
import type { OverviewData } from '@/lib/schemas/overview'
import type { Trip } from '@/lib/types'
import { Button } from './ui/Button'

/** Sugestões de bagagem com base na previsão (ou no clima médio do mês), para juntar à checklist. */
export default function SugestoesBagagem({ trip }: { trip: Trip }) {
  const ov = trip.modules.overview?.data as OverviewData | undefined
  const dest = ov?.extras?.destino
  const [previsao, setPrevisao] = useState<TempoResumo>()
  const lat = dest?.lat, lon = dest?.lon
  useEffect(() => {
    if (lat == null || lon == null || !trip.dataInicio) return
    let vivo = true
    getForecast(lat, lon, trip.dataInicio, trip.dataFim).then((d) => {
      if (!vivo || !d.length) return
      setPrevisao({ tMin: Math.min(...d.map((x) => x.tMin)), tMax: Math.max(...d.map((x) => x.tMax)), diasChuva: d.filter((x) => x.chuvaMm >= 2).length, fonte: 'previsao' })
    }).catch(() => undefined)
    return () => { vivo = false }
  }, [lat, lon, trip.dataInicio, trip.dataFim])
  const mes = trip.dataInicio ? Number(trip.dataInicio.slice(5, 7)) : undefined
  const clima = mes ? ov?.extras?.clima?.find((c) => c.mes === mes) : undefined
  const tempo: TempoResumo | undefined = previsao ?? (clima ? { tMin: clima.tMin, tMax: clima.tMax, diasChuva: clima.diasChuva, fonte: 'clima' } : undefined)

  const ja = new Set(trip.checklist.map((c) => norm(c.texto)))
  const sugestoes = sugerirBagagem(trip, tempo, numeroDeDias(trip)).filter((s) => !ja.has(norm(s)))
  const juntar = (lista: string[]) => void patchTrip(trip.id, (t) => ({ checklist: [...t.checklist, ...lista.map((texto) => ({ id: newId(), categoria: 'bagagem' as const, texto, feito: false }))] }))
  if (!sugestoes.length) return <p className="text-sm text-slate-500">Já tens todas as sugestões de bagagem na checklist.</p>
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">{tempo ? `Com base ${tempo.fonte === 'previsao' ? 'na previsão do tempo' : 'no clima médio do mês'}: ${Math.round(tempo.tMin)}° a ${Math.round(tempo.tMax)}°${tempo.diasChuva ? `, ${tempo.diasChuva} dia(s) de chuva` : ''}.` : 'Gera o Planeador para as sugestões terem em conta o tempo.'}</p>
      <ul className="flex flex-wrap gap-2">
        {sugestoes.map((s) => (
          <li key={s}><button type="button" onClick={() => juntar([s])} className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800" aria-label={`Juntar à checklist: ${s}`}><Plus size={13} />{s}</button></li>
        ))}
      </ul>
      <Button variant="secondary" onClick={() => juntar(sugestoes)}>Juntar todas à checklist</Button>
    </div>
  )
}
