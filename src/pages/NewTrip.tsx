import { useState } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { useLocation, useNavigate } from 'react-router-dom'
import RoteiroForm from '@/components/RoteiroForm'
import { cn } from '@/lib/utils'
import TripForm from '@/components/TripForm'
import { createTripObject, saveTrip } from '@/lib/db'
import { capaAutomatica } from '@/lib/capa'
import { useSettings } from '@/store/settingsStore'

export default function NewTrip() {
  const nav = useNavigate()
  const { settings } = useSettings()
  const [multi, setMulti] = useState(false)
  const pre = (useLocation().state ?? {}) as { origem?: string; destino?: string; dataInicio?: string; dataFim?: string; adultos?: number }
  const initial = { titulo: '', origem: pre.origem ?? '', destino: pre.destino ?? '', dataInicio: pre.dataInicio, dataFim: pre.dataFim, flexivel: false, moeda: settings.moedaPreferida, perfil: { ...settings.perfilPorOmissao, adultos: pre.adultos ?? settings.perfilPorOmissao.adultos } }
  return (
    <div>
      <PageHeader sobretitulo="Planear" titulo="Nova viagem" className="mb-5">Uma cidade ou um roteiro com várias: diz para onde vais e a app trata do resto.</PageHeader>
      <div role="tablist" aria-label="Tipo de viagem" className="mb-4 flex gap-2">
        {([[false, 'Uma cidade'], [true, 'Várias cidades (roteiro)']] as const).map(([m, l]) => (
          <button key={l} role="tab" type="button" aria-selected={multi === m} onClick={() => setMulti(m)} className={cn('rounded-xl border px-4 py-2 text-sm font-semibold transition', multi === m ? 'border-gold/70 bg-white/70 text-gold-deep shadow-[0_0_20px_-6px_rgb(226_184_107/.6)] dark:bg-white/10 dark:text-gold-soft' : 'vidro border-transparent text-slate-600 dark:text-slate-300')}>{l}</button>
        ))}
      </div>
      <div className="vidro max-w-4xl rounded-3xl p-5 sm:p-6">
      {multi ? <RoteiroForm initial={initial} submitLabel="Criar roteiro" onDone={(t) => { void capaAutomatica(t); nav(`/viagem/${t.id}`) }} /> : <TripForm
        submitLabel="Criar viagem"
        initial={initial}
        onSubmit={async (v) => {
          const trip = createTripObject(v)
          await saveTrip(trip)
          void capaAutomatica(trip)
          nav(`/viagem/${trip.id}`)
        }}
      />}
      </div>
    </div>
  )
}
