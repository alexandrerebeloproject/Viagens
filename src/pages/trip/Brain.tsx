import { useRef, useState } from 'react'
import { confirmar } from '@/lib/dialogs'
import { useLiveQuery } from 'dexie-react-hooks'
import { Lightbulb, Send, Square, Trash2 } from 'lucide-react'
import { InsightCard } from '@/components/InsightsPanel'
import ModuleRunner from '@/components/ModuleRunner'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ACOES_RAPIDAS, chatSystemPrompt, descreverAcao, extrairAcoes, prepararAcao, type Acao } from '@/lib/chat'
import { db, patchTrip, updateModuleData } from '@/lib/db'
import { eConflito, todosInsights } from '@/lib/insights'
import { createProvider } from '@/lib/llm'
import { LLMError } from '@/lib/llm/errors'
import { brainDef } from '@/lib/modules/brain'
import { hotelBaseCoords, recomputeDayTravel } from '@/lib/modules/itinerary'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import SourceList from '@/components/SourceList'
import type { ChatMessage, Source, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { cn } from '@/lib/utils'

const HISTORICO_MAX = 20

function Mensagem({ m, trip }: { m: ChatMessage; trip: Trip }) {
  const [erro, setErro] = useState('')
  const { texto, acoes } = m.role === 'assistant' ? extrairAcoes(m.content) : { texto: m.content, acoes: [] as Acao[] }

  const aplicar = async (a: Acao, idx: number) => {
    setErro('')
    const r = prepararAcao(trip, a)
    if (!r.ok) { setErro(r.erro); return }
    try {
      await patchTrip(trip.id, r.patch)
      if (r.hotelBase) {
        // recalcula as deslocações a partir do novo hotel (melhor esforço: precisa de rede)
        const t = (await db.trips.get(trip.id))!
        const it = t.modules.itinerary?.data as ItineraryData | undefined
        if (it) {
          const origem = hotelBaseCoords(t, r.hotelBase)
          const dias = await Promise.all(it.dias.map((d) => recomputeDayTravel(d, origem).catch(() => d)))
          await updateModuleData<ItineraryData>(trip.id, 'itinerary', (cur) => ({ ...cur, dias }))
        }
      }
      if (m.id != null) await db.chats.update(m.id, { aplicadas: [...(m.aplicadas ?? []), idx] })
    } catch (e) { setErro((e as Error).message) }
  }

  return (
    <div className={cn('w-fit max-w-[85%] space-y-2 rounded-2xl px-3 py-2 text-sm', m.role === 'user' ? 'ml-auto bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800')}>
      <p className="whitespace-pre-wrap">{texto}</p>
      {acoes.map((a, i) => {
        const feita = m.aplicadas?.includes(i)
        return (
          <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white p-2 dark:border-slate-600 dark:bg-slate-900">
            <span className="flex-1">{descreverAcao(a)}</span>
            <Button variant={feita ? 'secondary' : 'primary'} disabled={feita} onClick={() => void aplicar(a, i)}>{feita ? 'Aplicado' : 'Aplicar'}</Button>
          </div>
        )
      })}
      {m.role === 'assistant' && <SourceList compact sources={m.fontes ?? []} />}
      {erro && <p role="alert" className="text-xs text-red-600">{erro}</p>}
    </div>
  )
}

function Chat({ trip }: { trip: Trip }) {
  const { settings } = useSettings()
  const msgs = useLiveQuery(() => db.chats.where('tripId').equals(trip.id).sortBy('createdAt'), [trip.id]) ?? []
  const [texto, setTexto] = useState('')
  const [parcial, setParcial] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const abort = useRef<AbortController | null>(null)
  const aCorrer = parcial !== null

  const enviar = async (conteudo: string) => {
    const t = conteudo.trim()
    if (!t || aCorrer) return
    setErro(''); setTexto('')
    const agora = () => new Date().toISOString()
    await db.chats.add({ tripId: trip.id, role: 'user', content: t, createdAt: agora() })
    const historico = [...msgs, { role: 'user' as const, content: t }].slice(-HISTORICO_MAX).map((m) => ({ role: m.role, content: m.content }))
    abort.current = new AbortController()
    let acumulado = ''
    let fontes: Source[] = []
    setParcial('')
    try {
      const provider = createProvider(settings)
      for await (const parte of provider.chat(historico, { system: chatSystemPrompt((await db.trips.get(trip.id)) ?? trip), useSearch: settings.pesquisaWeb !== false, signal: abort.current.signal, onSources: (f) => { fontes = f } })) {
        acumulado += parte
        setParcial(acumulado)
      }
    } catch (e) {
      if (!(e instanceof LLMError && e.kind === 'cancelled') && (e as Error).name !== 'AbortError') setErro((e as Error).message)
    } finally {
      if (acumulado.trim()) await db.chats.add({ tripId: trip.id, role: 'assistant', content: acumulado, createdAt: agora(), ...(fontes.length ? { fontes } : {}) })
      setParcial(null)
    }
  }

  const vazio = msgs.length === 0 && !aCorrer
  const semChave = !settings.apiKey.trim()
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ACOES_RAPIDAS.map((a) => <Button key={a.rotulo} variant="secondary" disabled={aCorrer || semChave} onClick={() => void enviar(a.pergunta)}>{a.rotulo}</Button>)}
        {msgs.length > 0 && <Button variant="ghost" disabled={aCorrer} onClick={async () => { if (await confirmar('Apagar a conversa desta viagem?')) void db.chats.where('tripId').equals(trip.id).delete() }}><Trash2 size={14} />Limpar conversa</Button>}
      </div>
      <div className="space-y-2" aria-live="polite">
        {vazio && <p className="text-sm text-slate-500">Pergunta o que quiseres sobre a viagem: o assistente conhece o planeamento todo e sugere alternativas.</p>}
        {msgs.map((m) => <Mensagem key={m.id} m={m} trip={trip} />)}
        {aCorrer && <div className="max-w-[85%] rounded-2xl bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800"><p className="whitespace-pre-wrap">{extrairAcoes(parcial ?? '').texto || 'A pensar…'}</p></div>}
      </div>
      {semChave && <p className="text-sm">Falta a chave de API nas Definições.</p>}
      {erro && <Card role="alert" className="border-red-300 text-sm text-red-600">{erro}</Card>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void enviar(texto) }}>
        <input aria-label="Mensagem" className="flex-1" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pergunta algo sobre a viagem…" disabled={semChave} />
        {aCorrer ? <Button type="button" variant="secondary" onClick={() => abort.current?.abort()}><Square size={14} />Parar</Button> : <Button type="submit" disabled={!texto.trim() || semChave}><Send size={14} />Enviar</Button>}
      </form>
    </div>
  )
}

export default function Brain({ trip }: { trip: Trip }) {
  const todos = todosInsights(trip).filter((i) => !eConflito(i))
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Segundo cérebro</h2>
      <details className="rounded-2xl border border-slate-200 bg-white/70 p-3 backdrop-blur dark:border-slate-700 dark:bg-slate-800/60"><summary className="flex cursor-pointer items-center gap-2 text-sm font-medium"><Lightbulb size={16} className="text-amber-500" />Insights ({todos.length})</summary><div className="mt-2 space-y-2">
        {todos.length ? <ul className="space-y-2">{todos.map((i) => <InsightCard key={i.id} trip={trip} i={i} />)}</ul> : <p className="text-sm text-slate-500">Sem insights por agora (os conflitos estão no sino 🔔 junto ao título da viagem). Gera os módulos e carrega em «Gerar» abaixo para uma análise mais profunda.</p>}
        {(trip.insightsDispensados?.length ?? 0) > 0 && <Button variant="ghost" onClick={() => void patchTrip(trip.id, () => ({ insightsDispensados: [] }))}>Mostrar ignorados ({trip.insightsDispensados!.length})</Button>}
      </div></details>
      <ModuleRunner trip={trip} def={brainDef} title="Análise do segundo cérebro">{() => <p className="text-sm text-slate-500">Os insights da análise aparecem acima, misturados com as deteções automáticas.</p>}</ModuleRunner>
      <Section title="Conversa"><Chat trip={trip} /></Section>
    </div>
  )
}
