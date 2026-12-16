import { lazy, Suspense, type ComponentProps } from 'react'

const MapViewLazy = lazy(() => import('./MapView'))
const ClimateChartLazy = lazy(() => import('./ClimateChart'))
const BudgetChartLazy = lazy(() => import('./BudgetChart'))
const CompareRadarLazy = lazy(() => import('./CompareRadar'))
const loadCharts = () => import('./DashboardCharts')
const GastoDonutLazy = lazy(() => loadCharts().then((m) => ({ default: m.GastoDonut })))
const DiasBarrasLazy = lazy(() => loadCharts().then((m) => ({ default: m.DiasBarras })))
const fallback = <p className="text-sm text-slate-500">A carregar…</p>

export const Map = (p: ComponentProps<typeof MapViewLazy>) => <Suspense fallback={fallback}><MapViewLazy {...p} /></Suspense>
export const ClimateChart = (p: ComponentProps<typeof ClimateChartLazy>) => <Suspense fallback={fallback}><ClimateChartLazy {...p} /></Suspense>
export const BudgetChart = (p: ComponentProps<typeof BudgetChartLazy>) => <Suspense fallback={fallback}><BudgetChartLazy {...p} /></Suspense>
export const GastoDonut = (p: ComponentProps<typeof GastoDonutLazy>) => <Suspense fallback={fallback}><GastoDonutLazy {...p} /></Suspense>
export const DiasBarras = (p: ComponentProps<typeof DiasBarrasLazy>) => <Suspense fallback={fallback}><DiasBarrasLazy {...p} /></Suspense>
export const CompareRadar = (p: ComponentProps<typeof CompareRadarLazy>) => <Suspense fallback={fallback}><CompareRadarLazy {...p} /></Suspense>
