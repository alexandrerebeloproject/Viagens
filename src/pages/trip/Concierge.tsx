import { useRef, useState } from 'react'
import { CheckCircle2, Circle, Loader2, XCircle, MinusCircle, Rocket, X } from 'lucide-react'
import ModuleRunner from '@/components/ModuleRunner'
import Disclaimer from '@/components/Disclaimer'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { checklistNova, contactosNovos, reservasNovas } from '@/lib/conciergeActions'
import { db, patchTrip, saveModule } from '@/lib/db'
import { createProvider } from '@/lib/llm'
import { runModule } from '@/lib/llm/runModule'
import { modulosEmFalta } from '@/lib/orchestratorView'
import { PASSOS, planearTudo, progressoInicial, type Progresso } from '@/lib/orchestrator'
import { conciergeDef } from '@/lib/modules/concierge'
import type { ConciergeData } from '@/lib/schemas/concierge'
import type { Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'

const ICONE = {
  pendente: <Circle size={16} className="text-slate-400" />,
  a_correr: <Loader2 size={16} className="animate-spin text-sky-700 dark:text-sky-400" />,
  feito: <CheckCircle2 size={16} className="text-green-600" />,
  ja_existia: <MinusCircle size={16} className="text-slate-400" />,
  erro: <XCircle size={16} className="text-red-600" />,
}
const TEXTO = { pendente: 'Por fazer', a_correr: 'A gerar…', feito: 'Feito', ja_existia: 'Já existia', erro: 'Falhou' }

function Orquestrador({ trip, pausaMs }: { trip: Trip; pausaMs: number }) {
  const { settings } = useSettings()
  const [prog, setProg] = useState<Progresso | null>(null)
  const [msg, setMsg] = useState('')
  const [aCorrer, setACorrer] = useState(false)
  const [erro, setErro] = useState('')
  const abort = useRef<AbortController | null>(null)
  const atual = prog ?? progressoInicial(trip)
  const falhados = PASSOS.filter((p) => atual[p.key]?.estado === 'erro').length
  const emFalta = modulosEmFalta(atual)

  const correr = async (refazer: boolean) => {
    if (refazer && !confirm('Isto volta a gerar TODOS os módulos e substitui o que existe (incluindo edições manuais). Continuar?')) return
    setErro(''); setACorrer(true)
    abort.current = new AbortController()
    try {
      const provider = createProvider(settings)
      const res = await planearTudo(trip, {
        signal: abort.current.signal,
        pauseMs: pausaMs,
        onProgress: setProg,
        reload: async () => (await db.trips.get(trip.id))!,
        runStep: async (key, t) => {
          const passo = PASSOS.find((p) => p.key === key)!
          setMsg(`${passo.label}: a pesquisar e organizar…`)
          const r = await runModule(passo.def, t, provider, { model: settings.model, signal: abort.current?.signal, onProgress: (m) => setMsg(`${passo.label}: ${m}`) })
          await saveModule(trip.id, key, r)
        },
      }, { refazer, anterior: refazer ? Object.fromEntries(PASSOS.map((p) => [p.key, { estado: 'pendente' as const }])) : prog ? Object.fromEntries(Object.entries(prog).map(([k, v]) => [k, v.estado === 'erro' ? { estado: 'pendente' as const } : v])) : undefined })
      setProg(res)
    } catch (e) { setErro((e as Error).message) } finally { setACorrer(false); setMsg('') }
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Planear tudo</h3>
          <p className="text-sm text-slate-500">Gera por ordem: Planeador, Hotéis, Transportes, Experiências, Itinerário, Orçamento, Concierge e Insights. Pede um módulo de cada vez, com pausa, para respeitar a quota gratuita.</p>
        </div>
        {aCorrer ? <Button variant="secondary" onClick={() => abort.current?.abort()}><X size={16} />Cancelar</Button> : (
          <div className="flex gap-2">
            {(falhados > 0 || emFalta > 0) && <Button onClick={() => void correr(false)}><Rocket size={16} />{falhados > 0 ? 'Repetir os que falharam' : emFalta === PASSOS.length ? 'Planear tudo' : 'Gerar o que falta'}</Button>}
            {emFalta === 0 && falhados === 0 && <Button variant="secondary" onClick={() => void correr(true)}>Refazer tudo</Button>}
          </div>
        )}
      </div>
      <ol className="grid gap-1 text-sm sm:grid-cols-2">
        {PASSOS.map((p) => {
          const r = atual[p.key] ?? { estado: 'pendente' as const }
          return (
            <li key={p.key} className="flex items-start gap-2">
              <span className="mt-0.5">{ICONE[r.estado]}</span>
              <span><strong>{p.label}</strong> <span className="text-slate-500">· {TEXTO[r.estado]}</span>{r.erro && <span role="alert" className="block text-xs text-red-600">{r.erro}</span>}</span>
            </li>
          )
        })}
      </ol>
      {aCorrer && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={14} />{msg || 'A iniciar…'}</p>}
      {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
    </Card>
  )
}

const NIVEL = { baixa: 'text-green-700', media: 'text-amber-600', alta: 'text-red-600' }

function Content({ d, trip }: { d: ConciergeData; trip: Trip }) {
  const novasReservas = reservasNovas(trip, d)
  const novaChecklist = checklistNova(trip, d)
  const novosContactos = contactosNovos(trip, d)
  return (
    <div className="space-y-4">
      <Section title="Importar para a viagem">
        <div className="flex flex-wrap gap-2 text-sm">
          <Button variant="secondary" disabled={!novasReservas.length} onClick={() => void patchTrip(trip.id, (t) => ({ bookings: [...t.bookings, ...reservasNovas(t, d)] }))}>Reservas sugeridas ({novasReservas.length})</Button>
          <Button variant="secondary" disabled={!novaChecklist.length} onClick={() => void patchTrip(trip.id, (t) => ({ checklist: [...t.checklist, ...checklistNova(t, d)] }))}>Checklist ({novaChecklist.length})</Button>
          <Button variant="secondary" disabled={!novosContactos.length} onClick={() => void patchTrip(trip.id, (t) => ({ contactos: [...(t.contactos ?? []), ...contactosNovos(t, d)] }))}>Contactos ({novosContactos.length})</Button>
        </div>
        <p className="text-xs text-slate-500">Os itens ficam no Dashboard, onde os podes editar. Nada é importado sem carregares.</p>
      </Section>

      {d.riscos.length > 0 && (
        <Section title="Riscos">
          <ul className="space-y-2 text-sm">{d.riscos.map((r) => (
            <li key={r.risco}><strong>{r.risco}</strong> <span className={NIVEL[r.probabilidade]}>prob. {r.probabilidade}</span> · <span className={NIVEL[r.impacto]}>impacto {r.impacto}</span><br /><span className="text-slate-500">{r.mitigacao}</span></li>))}</ul>
        </Section>
      )}
      {d.planosAlternativos.length > 0 && (
        <Section title="Plano B">
          <div className="grid gap-3 sm:grid-cols-2">{d.planosAlternativos.map((p) => (
            <div key={p.cenario} className="text-sm"><p className="font-medium">{p.cenario}</p>
              <ul className="list-disc pl-5">{p.oQueFazer.map((x) => <li key={x}>{x}</li>)}</ul>
              {p.direitos && <p className="text-xs text-slate-500">Direitos: {p.direitos}</p>}
              {p.contactos.length > 0 && <p className="text-xs text-slate-500">Contactos: {p.contactos.join('; ')}</p>}</div>))}</div>
        </Section>
      )}
      {d.alternativasMauTempo.length > 0 && (
        <Section title="Se chover"><ul className="space-y-1 text-sm">{d.alternativasMauTempo.map((a) => <li key={a.dia}><strong>Dia {a.dia}:</strong> {a.alternativa}</li>)}</ul></Section>
      )}
      {d.reservasSugeridas.length > 0 && (
        <Section title="Reservas sugeridas">
          <ul className="space-y-1 text-sm">{d.reservasSugeridas.map((r) => <li key={r.descricao}><span className="rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">{r.tipo}</span> {r.descricao} — <span className="text-slate-500">{r.quandoReservar}</span>{r.link?.startsWith('https://') && <> · <a className="text-sky-700 dark:text-sky-400 underline" href={r.link} target="_blank" rel="noopener noreferrer">link</a></>}</li>)}</ul>
        </Section>
      )}
      {d.documentosLembrete.length > 0 && (
        <Section title="Documentos a tratar"><ul className="list-disc space-y-1 pl-5 text-sm">{d.documentosLembrete.map((x) => <li key={x.documento}>{x.documento} <span className="text-slate-500">({x.prazo})</span></li>)}</ul></Section>
      )}
      <Disclaimer />
    </div>
  )
}

/** `pausaMs`: pausa entre pedidos ao LLM (quota gratuita); só os testes a reduzem. */
export default function Concierge({ trip, pausaMs = 1500 }: { trip: Trip; pausaMs?: number }) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Plano total</h2>
      <Orquestrador trip={trip} pausaMs={pausaMs} />
      <ModuleRunner trip={trip} def={conciergeDef} title="Riscos, plano B e reservas">
        {(d) => <Content d={d} trip={trip} />}
      </ModuleRunner>
    </div>
  )
}
