import { useEffect, useState } from 'react'
import { getForecast, type DailyForecast } from '@/lib/apis/openMeteo'
import { formatDate } from '@/lib/format'
import type { OverviewData } from '@/lib/schemas/overview'
import type { Trip } from '@/lib/types'

/** Previsão real a 16 dias (Open-Meteo) para as datas da viagem. Falha em silêncio quando offline. */
export default function Forecast({ trip }: { trip: Trip }) {
  const dest = (trip.modules.overview?.data as OverviewData | undefined)?.extras?.destino
  const [dias, setDias] = useState<DailyForecast[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    if (!dest) return
    let vivo = true
    getForecast(dest.lat, dest.lon, trip.dataInicio, trip.dataFim).then((d) => vivo && setDias(d)).catch(() => vivo && setErro(true))
    return () => { vivo = false }
  }, [dest, trip.dataInicio, trip.dataFim])
  if (!dest) return <p className="text-sm text-slate-500">Gera o Planeador para localizar o destino e ver a previsão.</p>
  if (erro) return <p className="text-sm text-slate-500">Previsão indisponível (sem ligação?).</p>
  if (!dias) return <p className="text-sm text-slate-500">A carregar previsão…</p>
  if (!dias.length) return <p className="text-sm text-slate-500">Sem previsão para estas datas.</p>
  return (
    <div className="space-y-1">
    <ul className="grid gap-2 text-sm sm:grid-cols-4">
      {dias.map((d) => (
        <li key={d.data} className="rounded-lg border border-slate-200 p-2 dark:border-slate-700">
          <p className="font-medium">{formatDate(d.data)}</p>
          <p>{Math.round(d.tMin)}° / {Math.round(d.tMax)}°</p>
          <p className={d.chuvaMm >= 2 ? 'text-sky-700 dark:text-sky-400' : 'text-slate-500'}>{d.chuvaMm >= 2 ? `Chuva ${d.chuvaMm.toFixed(0)} mm` : 'Sem chuva'}</p>
        </li>
      ))}
    </ul>
    <p className="text-xs text-slate-500">Fonte: <a className="underline" href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (previsão meteorológica).</p>
    </div>
  )
}
