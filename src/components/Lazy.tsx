import { lazy, Suspense, type ComponentProps } from 'react'

const MapViewLazy = lazy(() => import('./MapView'))
const ClimateChartLazy = lazy(() => import('./ClimateChart'))
const BudgetChartLazy = lazy(() => import('./BudgetChart'))
const fallback = <p className="text-sm text-slate-500">A carregar…</p>

export const Map = (p: ComponentProps<typeof MapViewLazy>) => <Suspense fallback={fallback}><MapViewLazy {...p} /></Suspense>
export const ClimateChart = (p: ComponentProps<typeof ClimateChartLazy>) => <Suspense fallback={fallback}><ClimateChartLazy {...p} /></Suspense>
export const BudgetChart = (p: ComponentProps<typeof BudgetChartLazy>) => <Suspense fallback={fallback}><BudgetChartLazy {...p} /></Suspense>
