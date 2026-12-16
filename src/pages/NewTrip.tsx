import { useNavigate } from 'react-router-dom'
import TripForm from '@/components/TripForm'
import { createTripObject, saveTrip } from '@/lib/db'
import { useSettings } from '@/store/settingsStore'

export default function NewTrip() {
  const nav = useNavigate()
  const { settings } = useSettings()
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Nova viagem</h1>
      <TripForm
        submitLabel="Criar viagem"
        initial={{ titulo: '', origem: '', destino: '', flexivel: false, moeda: settings.moedaPreferida, perfil: settings.perfilPorOmissao }}
        onSubmit={async (v) => {
          const trip = createTripObject(v)
          await saveTrip(trip)
          nav(`/viagem/${trip.id}`)
        }}
      />
    </div>
  )
}
