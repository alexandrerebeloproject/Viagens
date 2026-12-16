import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import SourceList from './SourceList'
import { ORIGENS_POR_MODULO } from '@/lib/origens'
import { saveModule } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import { LLMError } from '@/lib/llm/errors'
import { createProvider } from '@/lib/llm'
import { runModule, type ModuleDef } from '@/lib/llm/runModule'
import { formatDate } from '@/lib/format'
import type { ModuleResult, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'

interface Props<T, U> {
  trip: Trip
  def: ModuleDef<T, U>
  title: string
  children: (data: U, result: ModuleResult<U>) => ReactNode
}

/** Botão "Gerar/Regenerar" + estados (a gerar, erro com tentar de novo, dados desatualizados) + resultado. */
export default function ModuleRunner<T, U = T>({ trip, def, title, children }: Props<T, U>) {
  const { settings } = useSettings()
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState<LLMError | Error | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const result = trip.modules[def.key] as ModuleResult<U> | undefined
  const stale = !!result && result.inputsHash !== hashInputs(trip)

  const run = async () => {
    if (result && !confirm('Regenerar substitui o resultado atual (incluindo edições manuais). Continuar?')) return
    setError(null)
    setRunning(true)
    abortRef.current = new AbortController()
    try {
      const provider = createProvider(settings)
      const r = await runModule(def, trip, provider, {
        model: settings.model, onProgress: setProgress, signal: abortRef.current.signal,
      })
      await saveModule(trip.id, def.key, r)
    } catch (e) {
      if (!(e instanceof LLMError && e.kind === 'cancelled')) setError(e as Error)
    } finally {
      setRunning(false)
      setProgress('')
    }
  }

  const noKey = !settings.apiKey.trim()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{title}</h2>
        {running ? (
          <Button variant="secondary" onClick={() => abortRef.current?.abort()}><X size={16} />Cancelar</Button>
        ) : (
          <Button onClick={() => void run()} disabled={noKey}>
            {result ? <RefreshCw size={16} /> : <Sparkles size={16} />}{result ? 'Regenerar' : 'Gerar'}
          </Button>
        )}
      </div>

      {noKey && (
        <Card><p className="text-sm">Falta a chave de API. <Link to="/definicoes" className="text-sky-700 dark:text-sky-400 underline">Abrir Definições</Link></p></Card>
      )}
      {running && (
        <Card role="status" className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} />{progress || 'A iniciar…'}</Card>
      )}
      {error && (
        <Card role="alert" className="space-y-2 border-red-300 text-sm">
          <p className="text-red-600">{error.message}</p>
          {error instanceof LLMError && error.rawText && (
            <details><summary className="cursor-pointer">Ver a informação recolhida (não se perdeu)</summary>
              <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap text-xs">{error.rawText}</pre></details>
          )}
          <Button variant="secondary" onClick={() => void run()}><RefreshCw size={16} />Tentar de novo</Button>
        </Card>
      )}
      {stale && !running && (
        <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Os dados da viagem mudaram desde que isto foi gerado. Considera regenerar.
        </p>
      )}
      {result && (
        <>
          <p className="text-xs text-slate-500">Gerado em {formatDate(result.generatedAt)} com {result.model}</p>
          {children(result.data, result)}
          <SourceList sources={result.sources} extra={ORIGENS_POR_MODULO[def.key]} />
        </>
      )}
    </div>
  )
}
