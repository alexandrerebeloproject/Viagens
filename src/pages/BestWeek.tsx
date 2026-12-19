import { useEffect, useRef, useState, type FormEvent } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2, RefreshCw, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import Disclaimer from '@/components/Disclaimer'
import SourceList from '@/components/SourceList'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { capaAutomatica } from '@/lib/capa'
import { flightLinks, hotelLinks } from '@/lib/deeplinks'
import { createProvider } from '@/lib/llm'
import { LLMError } from '@/lib/llm/errors'
import { runBestWeek, type BestWeekResult } from '@/lib/llm/runBestWeek'
import { addDays, datasCandidatas, diasEntre, passoEfetivo, rankingSemanas, top3, type BestWeekInput } from '@/lib/bestWeek'
import { formatDate, formatMoney } from '@/lib/format'
import { useSettings } from '@/store/settingsStore'

const CACHE_KEY = 'bestweek:last'
const SEM_EXPIRAR = 8.64e15 - 1

export default function BestWeek() {
  const nav = useNavigate()
  const { settings } = useSettings()
  const [params] = useSearchParams()
  const [destino, setDestino] = useState(params.get('destino') ?? '')
  const [origem, setOrigem] = useState('')
  const [janelaInicio, setJanelaInicio] = useState('')
  const [janelaFim, setJanelaFim] = useState('')
  const [dias, setDias] = useState(7)
  const [passo, setPasso] = useState(1)
  const [pessoas, setPessoas] = useState(2)
  const [tipo, setTipo] = useState<BestWeekInput['perfil']>(settings.perfilPorOmissao.tipo)
  const [result, setResult] = useState<BestWeekResult | null>(null)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState<Error | null>(null)
  const [formError, setFormError] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    void db.cache.get(CACHE_KEY).then((e) => {
      const r = e?.value as BestWeekResult | undefined
      if (!r) return
      const i = r.input
      if (params.get('destino') && params.get('destino') !== i.destino) return
      setResult(r); setDestino(i.destino); setOrigem(i.origem); setJanelaInicio(i.janelaInicio); setJanelaFim(i.janelaFim)
      setDias(i.dias); setPasso(i.passo); setPessoas(i.pessoas); setTipo(i.perfil)
    })
  }, [params])

  const noKey = !settings.apiKey.trim()
  const valido = !!janelaInicio && !!janelaFim && janelaFim >= janelaInicio && dias >= 1 && diasEntre(janelaInicio, janelaFim) + 1 >= dias
  const nCand = valido ? datasCandidatas({ janelaInicio, janelaFim, dias, passo }).length : 0
  const passoReal = valido ? passoEfetivo({ janelaInicio, janelaFim, dias, passo }) : passo

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!destino.trim() || !origem.trim()) return setFormError('Indica a origem e o destino.')
    if (!janelaInicio || !janelaFim) return setFormError('Indica o primeiro e o último dia possíveis.')
    if (!valido) return setFormError('A janela é mais curta do que a duração da viagem (ou o fim é anterior ao início).')
    setFormError(''); setError(null); setRunning(true)
    abortRef.current = new AbortController()
    const input: BestWeekInput = { destino: destino.trim(), origem: origem.trim(), janelaInicio, janelaFim, dias, passo: passoReal, pessoas, perfil: tipo, moeda: settings.moedaPreferida }
    try {
      const r = await runBestWeek(input, createProvider(settings), { model: settings.model, onProgress: setProgress, signal: abortRef.current.signal })
      setResult(r)
      await db.cache.put({ key: CACHE_KEY, value: r, expiresAt: SEM_EXPIRAR })
    } catch (err) {
      if (!(err instanceof LLMError && err.kind === 'cancelled')) setError(err as Error)
    } finally {
      setRunning(false); setProgress('')
    }
  }

  const planear = async (inicio: string) => {
    if (!result) return
    const i = result.input
    const trip = createTripObject({
      origem: i.origem, destino: i.destino, titulo: `Viagem a ${i.destino}`, flexivel: false, moeda: i.moeda,
      perfil: { ...defaultProfile, ...settings.perfilPorOmissao, tipo: i.perfil, adultos: Math.max(1, i.pessoas), criancas: 0, idadesCriancas: [] },
      dataInicio: inicio, dataFim: addDays(inicio, i.dias - 1),
    })
    await saveTrip(trip)
    void capaAutomatica(trip)
    nav(`/viagem/${trip.id}`)
  }

  const r = result
  const ranking = r ? rankingSemanas(r.data, r.input) : []
  const melhores = top3(ranking)
  const maxTotal = Math.max(1, ...ranking.map((o) => o.total))
  const moeda = r?.input.moeda ?? settings.moedaPreferida

  return (
    <div className="space-y-6">
      <PageHeader sobretitulo="Poupar" titulo="Melhor semana">Indica o período em que podes viajar e quantos dias queres ficar: a app estima o custo total (voos, hotel e restantes) de cada data de partida possível e mostra as 3 mais baratas. São <strong>estimativas</strong>: confirma os preços reais com as ligações de cada opção.</PageHeader>
      <form onSubmit={(e) => void submit(e)} className="vidro max-w-3xl space-y-4 rounded-3xl p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Destino *"><input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Roma, Itália" /></Field>
          <Field label="Origem *"><input value={origem} onChange={(e) => setOrigem(e.target.value)} placeholder="Porto" /></Field>
          <Field label="Posso partir a partir de"><input type="date" value={janelaInicio} onChange={(e) => setJanelaInicio(e.target.value)} /></Field>
          <Field label="Tenho de estar de volta até"><input type="date" value={janelaFim} min={janelaInicio} onChange={(e) => setJanelaFim(e.target.value)} /></Field>
          <Field label="Duração da viagem (dias)" hint={valido ? `${nCand} data(s) de partida a comparar` : undefined}>
            <input type="number" min={1} max={30} value={dias} onChange={(e) => setDias(Math.max(1, Number(e.target.value) || 1))} />
          </Field>
          <Field label="Comparar datas de partida" hint={passoReal !== passo ? `Ajustado para cada ${passoReal} dias (máx. 14 datas, para poupar quota)` : undefined}>
            <select value={passo} onChange={(e) => setPasso(Number(e.target.value))}>
              <option value={1}>Todos os dias</option><option value={2}>De 2 em 2 dias</option><option value={3}>De 3 em 3 dias</option><option value={7}>Semana a semana</option>
            </select>
          </Field>
          <Field label="Nº de pessoas"><input type="number" min={1} max={20} value={pessoas} onChange={(e) => setPessoas(Math.max(1, Number(e.target.value) || 1))} /></Field>
          <Field label="Tipo de viajante">
            <select value={tipo} onChange={(e) => setTipo(e.target.value as BestWeekInput['perfil'])}>
              <option value="solo">Solo</option><option value="casal">Casal</option><option value="familia">Família</option><option value="amigos">Amigos</option>
            </select>
          </Field>
        </div>
        {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
        {noKey && <Card><p className="text-sm">Falta a chave de API. <Link to="/definicoes" className="text-sky-700 underline dark:text-sky-400">Abrir Definições</Link></p></Card>}
        {running
          ? <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}><X size={16} />Cancelar</Button>
          : <Button type="submit" disabled={noKey}>{r ? <RefreshCw size={16} /> : <Sparkles size={16} />}{r ? 'Analisar de novo' : 'Encontrar a melhor semana'}</Button>}
      </form>

      {running && <Card role="status" className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} />{progress || 'A iniciar…'}</Card>}
      {error && (
        <Card role="alert" className="space-y-2 border-red-300 text-sm">
          <p className="text-red-600">{error.message}</p>
          {error instanceof LLMError && error.rawText && (
            <details><summary className="cursor-pointer">Ver a informação recolhida (não se perdeu)</summary><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap text-xs">{error.rawText}</pre></details>
          )}
        </Card>
      )}

      {r && (
        <div className="space-y-6">
          <p className="text-xs text-slate-500">Análise de {formatDate(r.generatedAt)} · {r.model} · {r.input.origem} → {r.input.destino}, {r.input.dias} dia(s), {r.input.pessoas} pessoa(s)</p>
          {r.emFalta.length > 0 && <p role="note" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">O modelo não estimou {r.emFalta.length} data(s) ({r.emFalta.map(formatDate).join(', ')}); ficaram de fora do ranking. Tenta analisar de novo.</p>}

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">As 3 melhores opções</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {melhores.map((o, idx) => {
                const params = { destino: r.input.destino, origem: r.input.origem, checkin: o.inicio, checkout: o.fim, adultos: r.input.pessoas, criancas: 0 }
                return (
                  <Card key={o.inicio} className="space-y-2">
                    <p className="text-xs font-medium text-slate-500">#{idx + 1}{o.parecida && idx > 0 ? ' · preço parecido com a 1.ª' : ''}</p>
                    <h3 className="font-semibold">{formatDate(o.inicio)} → {formatDate(o.fim)}</h3>
                    <p className="text-2xl font-bold">{formatMoney(o.total, moeda)}</p>
                    <p className="text-xs text-slate-500">{formatMoney(o.porPessoa, moeda)} por pessoa{o.maisCaroQueMelhor > 0 ? ` · +${formatMoney(o.maisCaroQueMelhor, moeda)} que a mais barata` : ''}</p>
                    <ul className="text-sm"><li>Voos: {formatMoney(o.voos, moeda)}</li><li>Alojamento: {formatMoney(o.hoteis, moeda)}</li><li>Restantes: {formatMoney(o.restantes, moeda)}</li></ul>
                    {o.fatores.length > 0 && <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300">{o.fatores.map((f) => <li key={f}>{f}</li>)}</ul>}
                    <p className="flex flex-wrap gap-x-3 text-xs">
                      {[...flightLinks(params), ...hotelLinks(params).slice(0, 1)].map((l) => <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline dark:text-sky-400">{l.label}</a>)}
                    </p>
                    <Button onClick={() => void planear(o.inicio)}>Planear esta semana</Button>
                  </Card>
                )
              })}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold">Todas as datas</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="text-left"><th className="p-2">Partida</th><th className="p-2">Regresso</th><th className="p-2">Total estimado</th><th className="w-1/3 p-2"><span className="sr-only">Comparação</span></th></tr></thead>
                <tbody>
                  {ranking.map((o, i) => (
                    <tr key={o.inicio} className={i < 3 ? 'font-medium' : ''}>
                      <td className="p-2">{formatDate(o.inicio)}</td><td className="p-2">{formatDate(o.fim)}</td><td className="p-2">{formatMoney(o.total, moeda)}</td>
                      <td className="p-2"><div className="h-3 rounded bg-gradient-to-r from-gold-deep to-gold" style={{ width: `${Math.max(4, (o.total / maxTotal) * 100)}%`, opacity: i < 3 ? 1 : 0.45 }} aria-hidden="true" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {(r.data.pressupostos.length > 0 || r.data.dicas.length > 0) && (
            <section className="grid gap-4 md:grid-cols-2">
              {r.data.pressupostos.length > 0 && <Card><h3 className="font-semibold">Pressupostos</h3><ul className="list-disc pl-5 text-sm">{r.data.pressupostos.map((p) => <li key={p}>{p}</li>)}</ul></Card>}
              {r.data.dicas.length > 0 && <Card><h3 className="font-semibold">Dicas para poupar</h3><ul className="list-disc pl-5 text-sm">{r.data.dicas.map((p) => <li key={p}>{p}</li>)}</ul></Card>}
            </section>
          )}
          <SourceList sources={r.sources} />
          <Disclaimer>Valores estimados com base em padrões de preços e épocas: não são preços em tempo real. Confirma sempre nos sites de reserva antes de decidir.</Disclaimer>
        </div>
      )}
    </div>
  )
}
