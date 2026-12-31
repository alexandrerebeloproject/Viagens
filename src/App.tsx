import { lazy, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Landing from './pages/Landing'
import { applyTheme, useSettings } from './store/settingsStore'

const Compare = lazy(() => import('./pages/Compare'))
const BestWeek = lazy(() => import('./pages/BestWeek'))
const Quota = lazy(() => import('./pages/Quota'))
const EmViagem = lazy(() => import('./pages/EmViagem'))
const Home = lazy(() => import('./pages/Home'))
const Settings = lazy(() => import('./pages/Settings'))
const NewTrip = lazy(() => import('./pages/NewTrip'))
const Ver = lazy(() => import('./pages/Ver'))
const TripLayout = lazy(() => import('./pages/trip/TripLayout'))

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
        <Route path="ver/:dados" element={<Ver />} />
        <Route path="quota" element={<Quota />} />
        <Route path="definicoes" element={<Settings />} />
        <Route path="viagem/:id/*" element={<TripLayout />} />
        <Route path="*" element={<p>Página não encontrada.</p>} />
      </Route>
    </Routes>
  )
}
