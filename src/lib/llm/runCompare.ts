import { z } from 'zod'
import { SYSTEM_PROMPT } from '../prompts/system'
import { comparePrompt } from '../prompts/compare'
import { CompareSchema, type CompareData } from '../schemas/compare'
import { alinharNomes, mesDe } from '../compare'
import { geocode } from '../apis/nominatim'
import { getMonthlyClimate, type MonthClimate } from '../apis/openMeteo'
import { LLMError } from './errors'
import type { LLMProvider } from './provider'
import type { Source } from '../types'

export interface CompareInput {
  destinos: string[]
  /** AAAA-MM */
  mes: string
  dias: number
  origem: string
  perfil: 'solo' | 'casal' | 'familia' | 'amigos'
  pessoas: number
  orcamento?: number
  moeda: string
}

export interface CompareResult {
  input: CompareInput
  data: CompareData
  /** Clima real do mês (Open-Meteo), por destino. */
  clima: Record<string, MonthClimate | undefined>
  sources: Source[]
  generatedAt: string
  model: string
}

const formatIssues = (err: { issues: { path: PropertyKey[]; message: string }[] }) =>
  err.issues.slice(0, 15).map((i) => `- ${i.path.map(String).join('.') || '(raiz)'}: ${i.message}`).join('\n')

/** Pesquisa → estruturação → validação (+1 tentativa) → clima real do mês. */
export async function runCompare(
  input: CompareInput, provider: LLMProvider,
  opts: { model: string; onProgress?: (m: string) => void; signal?: AbortSignal },
): Promise<CompareResult> {
  const progress = opts.onProgress ?? (() => {})
  const system = SYSTEM_PROMPT
  progress('A pesquisar fontes…')
  const research = await provider.research(comparePrompt(input), { system, signal: opts.signal })

  progress('A organizar resultados…')
  let feedback: string | undefined
  let data: CompareData | undefined
  for (let attempt = 0; attempt < 2 && data === undefined; attempt++) {
    const json = await provider.structure(research.text, CompareSchema as z.ZodType, { system, feedback, signal: opts.signal }).catch((e) => {
      if (e instanceof LLMError && e.kind === 'invalid') {
        if (attempt === 0) { feedback = 'A resposta anterior não era JSON válido.'; return undefined }
        throw new LLMError('invalid', undefined, research.text)
      }
      throw e
    })
    if (json === undefined) continue
    const parsed = CompareSchema.safeParse(json)
    if (parsed.success) data = parsed.data
    else feedback = formatIssues(parsed.error)
  }
  if (data === undefined) throw new LLMError('invalid', feedback?.split('\n')[0], research.text)
  data = alinharNomes(data, input.destinos)

  progress('A obter o clima real do mês…')
  const clima: CompareResult['clima'] = {}
  const mes = mesDe(input.mes)
  for (const d of data.destinos) {
    try {
      const g = await geocode(d.nome)
      if (g) clima[d.nome] = (await getMonthlyClimate(g.lat, g.lon)).find((c) => c.mes === mes)
    } catch { /* o clima real é um complemento: falhar não impede a comparação */ }
  }
  return { input, data, clima, sources: research.sources, generatedAt: new Date().toISOString(), model: opts.model }
}
