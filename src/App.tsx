import { useEffect } from 'react'
import Compare from './pages/Compare'
import BestWeek from './pages/BestWeek'
import Quota from './pages/Quota'
import { Route, Routes } from 'react-router-dom'
import EmViagem from './pages/EmViagem'
import Layout from './components/Layout'
import Home from './pages/Home'
import Landing from './pages/Landing'
import Settings from './pages/Settings'
import NewTrip from './pages/NewTrip'
import TripLayout from './pages/trip/TripLayout'
import { applyTheme, useSettings } from './store/settingsStore'

export default function App() {
  const { load, settings, loaded } = useSettings()
  useEffect(() => { void load() }, [load])
  useEffect(() => { applyTheme(settings.tema) }, [settings.tema])
  if (!loaded) return <p className="p-6 text-sm">A carregar…</p>
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route element={<Layout />}>
        <Route path="viagens" element={<Home />} />
        <Route path="nova" element={<NewTrip />} />
        <Route path="comparar" element={<Compare />} />
        <Route path="melhor-semana" element={<BestWeek />} />
        <Route path="em-viagem" element={<EmViagem />} />
        <Route path="em-viagem/:id" element={<EmViagem />} />
        <Route path="quota" element={<Quota />} />
        <Route path="definicoes" element={<Settings />} />
        <Route path="viagem/:id/*" element={<TripLayout />} />
        <Route path="*" element={<p>Página não encontrada.</p>} />
      </Route>
    </Routes>
  )
}
