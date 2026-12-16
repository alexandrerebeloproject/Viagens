import type { ZodType } from 'zod'
import type { ModuleKey, ModuleResult, Trip } from '../types'
import { SYSTEM_PROMPT, tripContext } from '../prompts/system'
import { LLMError } from './errors'
import { hashInputs } from './hash'
import type { LLMProvider } from './provider'

export interface ModuleDef<T, U = T> {
  key: ModuleKey
  schema: ZodType<T>
  /** Módulos cujos dados já gerados entram como contexto (coerência e menos quota). */
  dependsOn?: ModuleKey[]
  /** Orçamento de caracteres do contexto (por omissão 24000). */
  contextChars?: number
  prompt: (trip: Trip, context: string) => string
  /** Cálculos determinísticos (geocodificação, rotas, câmbio, somas) depois da validação. */
  postProcess?: (data: T, trip: Trip, onProgress: (msg: string) => void) => Promise<U>
}

export interface RunOptions {
  model: string
  onProgress?: (msg: string) => void
  signal?: AbortSignal
}

const MAX_CONTEXT_CHARS = 24000

/** Contexto dos módulos já gerados. Cada módulo tem a sua parte do orçamento de caracteres
 *  (para que nenhum fique de fora) e os dados calculados pela app (`extras`) são omitidos. */
export function buildDependencyContext(trip: Trip, keys: ModuleKey[] = [], maxChars = MAX_CONTEXT_CHARS): string {
  const presentes = keys.filter((k) => trip.modules[k])
  if (!presentes.length) return ''
  const porModulo = Math.floor(maxChars / presentes.length)
  return presentes.map((k) => {
    const data = trip.modules[k]!.data
    const json = JSON.stringify(data, (key, v) => (key === 'extras' ? undefined : v))
    const corpo = json.length > porModulo ? json.slice(0, porModulo) + '…(truncado)' : json
    return `### ${k}\n${corpo}`
  }).join('\n\n')
}

function formatIssues(err: { issues: { path: PropertyKey[]; message: string }[] }): string {
  return err.issues.slice(0, 15).map((i) => `- ${i.path.map(String).join('.') || '(raiz)'}: ${i.message}`).join('\n')
}

/** Pipeline pesquisa → estruturação → validação (+1 tentativa) → pós-processamento. */
export async function runModule<T, U = T>(
  def: ModuleDef<T, U>,
  trip: Trip,
  provider: LLMProvider,
  opts: RunOptions,
): Promise<ModuleResult<U>> {
  const progress = opts.onProgress ?? (() => {})
  const ctx = buildDependencyContext(trip, def.dependsOn, def.contextChars)
  const system = SYSTEM_PROMPT
  const header = `DADOS DA VIAGEM\n${tripContext(trip)}${ctx ? `\n\nINFORMAÇÃO JÁ GERADA (mantém coerência)\n${ctx}` : ''}`

  progress('A pesquisar fontes…')
  const research = await provider.research(`${header}\n\n${def.prompt(trip, ctx)}`, { system, signal: opts.signal })

  progress('A organizar resultados…')
  let feedback: string | undefined
  let data: T | undefined
  for (let attempt = 0; attempt < 2 && data === undefined; attempt++) {
    const json = await provider.structure(research.text, def.schema, { system, feedback, signal: opts.signal }).catch((e) => {
      if (e instanceof LLMError && e.kind === 'invalid') {
        if (attempt === 0) { feedback = 'A resposta anterior não era JSON válido.'; return undefined }
        throw new LLMError('invalid', undefined, research.text)
      }
      throw e
    })
    if (json === undefined) continue
    const parsed = def.schema.safeParse(json)
    if (parsed.success) data = parsed.data
    else feedback = formatIssues(parsed.error)
  }
  if (data === undefined) throw new LLMError('invalid', feedback?.split('\n')[0], research.text)

  const final = (def.postProcess ? await def.postProcess(data, trip, progress) : data) as U

  return {
    data: final,
    sources: research.sources,
    generatedAt: new Date().toISOString(),
    model: opts.model,
    inputsHash: hashInputs(trip),
  }
}
