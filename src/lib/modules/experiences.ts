import { geocode } from '../apis/nominatim'
import type { ModuleDef } from '../llm/runModule'
import { experiencesPrompt } from '../prompts/experiences'
import { ExperiencesSchema, type ExperiencesData } from '../schemas/experiences'
import type { OverviewData } from '../schemas/overview'
import type { Trip } from '../types'
import { keepNearby } from './overview'

const MAX_GEOCODE = 15

export async function experiencesPostProcess(data: ExperiencesData, trip: Trip, progress: (m: string) => void): Promise<ExperiencesData> {
  const center = (trip.modules.overview?.data as OverviewData | undefined)?.extras?.destino
  const out = [...data.experiencias]
  const n = Math.min(out.length, MAX_GEOCODE)
  for (let i = 0; i < n; i++) {
    const e = out[i]
    progress(`A localizar experiências (${i + 1}/${n})…`)
    const q = e.local.nome || e.nome
    const hit = keepNearby(await geocode(`${q}, ${trip.destino}`).catch(() => undefined), center, 120)
    if (hit) out[i] = { ...e, local: { ...e.local, lat: hit.lat, lon: hit.lon } }
  }
  return { ...data, experiencias: out }
}

export const experiencesDef: ModuleDef<ExperiencesData> = {
  key: 'experiences',
  schema: ExperiencesSchema,
  dependsOn: ['overview'],
  prompt: (trip) => experiencesPrompt(trip),
  postProcess: experiencesPostProcess,
}
