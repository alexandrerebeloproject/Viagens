import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import RoteiroForm from '@/components/RoteiroForm'
import { cn } from '@/lib/utils'
import TripForm from '@/components/TripForm'
import { createTripObject, saveTrip } from '@/lib/db'
import { useSettings } from '@/store/settingsStore'

export default function NewTrip() {
  const nav = useNavigate()
  const { settings } = useSettings()
  const [multi, setMulti] = useState(false)
  const initial = { titulo: '', origem: '', destino: '', flexivel: false, moeda: settings.moedaPreferida, perfil: settings.perfilPorOmissao }
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Nova viagem</h1>
      <div role="tablist" aria-label="Tipo de viagem" className="mb-4 flex gap-2">
        {([[false, 'Uma cidade'], [true, 'Várias cidades (roteiro)']] as const).map(([m, l]) => (
          <button key={l} role="tab" type="button" aria-selected={multi === m} onClick={() => setMulti(m)} className={cn('rounded-full px-3 py-1 text-sm', multi === m ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700')}>{l}</button>
        ))}
      </div>
      {multi ? <RoteiroForm initial={initial} submitLabel="Criar roteiro" onDone={(t) => nav(`/viagem/${t.id}`)} /> : <TripForm
        submitLabel="Criar viagem"
        initial={initial}
        onSubmit={async (v) => {
          const trip = createTripObject(v)
          await saveTrip(trip)
          nav(`/viagem/${trip.id}`)
        }}
      />}
    </div>
  )
}
