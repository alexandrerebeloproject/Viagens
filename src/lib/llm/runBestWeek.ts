import type { z } from 'zod'
import { bestWeekPrompt } from '../prompts/bestWeek'
import { SYSTEM_PROMPT } from '../prompts/system'
import { BestWeekSchema, type BestWeekData } from '../schemas/bestWeek'
import { datasEmFalta, type BestWeekInput } from '../bestWeek'
import type { Source } from '../types'
import { LLMError } from './errors'
import type { LLMProvider } from './provider'

export interface BestWeekResult {
  input: BestWeekInput
  data: BestWeekData
  /** Datas candidatas sem estimativa do modelo. */
  emFalta: string[]
  sources: Source[]
  generatedAt: string
  model: string
}

const formatIssues = (err: { issues: { path: PropertyKey[]; message: string }[] }) =>
  err.issues.slice(0, 15).map((i) => `- ${i.path.map(String).join('.') || '(raiz)'}: ${i.message}`).join('\n')

/** Pesquisa → estruturação → validação (+1 tentativa). Os totais e o ranking calculam-se em código. */
export async function runBestWeek(
  input: BestWeekInput, provider: LLMProvider,
  opts: { model: string; onProgress?: (m: string) => void; signal?: AbortSignal },
): Promise<BestWeekResult> {
  const progress = opts.onProgress ?? (() => {})
  const system = SYSTEM_PROMPT
  progress('A pesquisar preços e épocas…')
  const research = await provider.research(bestWeekPrompt(input), { system, signal: opts.signal })

  progress('A organizar resultados…')
  let feedback: string | undefined
  let data: BestWeekData | undefined
  for (let attempt = 0; attempt < 2 && data === undefined; attempt++) {
    const json = await provider.structure(research.text, BestWeekSchema as z.ZodType, { system, feedback, signal: opts.signal }).catch((e) => {
      if (e instanceof LLMError && e.kind === 'invalid') {
        if (attempt === 0) { feedback = 'A resposta anterior não era JSON válido.'; return undefined }
        throw new LLMError('invalid', undefined, research.text)
      }
      throw e
    })
    if (json === undefined) continue
    const parsed = BestWeekSchema.safeParse(json)
    if (parsed.success) data = parsed.data
    else feedback = formatIssues(parsed.error)
  }
  if (data === undefined) throw new LLMError('invalid', feedback?.split('\n')[0], research.text)
  return { input, data, emFalta: datasEmFalta(data, input), sources: research.sources, generatedAt: new Date().toISOString(), model: opts.model }
}
