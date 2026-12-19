import { useEffect, useRef, useState, type FormEvent } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import SourceList from '@/components/SourceList'
import { METEO, OSM } from '@/lib/origens'
import Disclaimer from '@/components/Disclaimer'
import { CompareRadar } from '@/components/Lazy'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { capaAutomatica } from '@/lib/capa'
import { createProvider } from '@/lib/llm'
import { LLMError } from '@/lib/llm/errors'
import { runCompare, type CompareInput, type CompareResult } from '@/lib/llm/runCompare'
import { CRITERIOS, PERFIS_RANKING, type PerfilRankingKey } from '@/lib/schemas/compare'
import { corHeat, labelPerfil, perfilRankingDe, rankingPonderado } from '@/lib/compare'
import { formatDate } from '@/lib/format'
import { useSettings } from '@/store/settingsStore'

const CACHE_KEY = 'compare:last'
const SEM_EXPIRAR = 8.64e15 - 1

const mesAtual = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

export default function Compare() {
  const nav = useNavigate()
  const { settings } = useSettings()
  const [destinos, setDestinos] = useState<string[]>(['', ''])
  const [mes, setMes] = useState(mesAtual)
  const [dias, setDias] = useState(5)
  const [origem, setOrigem] = useState('')
  const [tipo, setTipo] = useState<CompareInput['perfil']>(settings.perfilPorOmissao.tipo)
  const [pessoas, setPessoas] = useState(2)
  const [orcamento, setOrcamento] = useState<number | undefined>()
  const [result, setResult] = useState<CompareResult | null>(null)
  const [perfilVista, setPerfilVista] = useState<PerfilRankingKey>(perfilRankingDe({ tipo: settings.perfilPorOmissao.tipo }))
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState<Error | null>(null)
  const [formError, setFormError] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    void db.cache.get(CACHE_KEY).then((e) => {
      const r = e?.value as CompareResult | undefined
      if (!r) return
      setResult(r)
      setDestinos(r.input.destinos); setMes(r.input.mes); setDias(r.input.dias); setOrigem(r.input.origem)
      setTipo(r.input.perfil); setPessoas(r.input.pessoas); setOrcamento(r.input.orcamento)
      setPerfilVista(perfilRankingDe({ tipo: r.input.perfil }))
    })
  }, [])

  const noKey = !settings.apiKey.trim()
  const setDestino = (i: number, v: string) => setDestinos((d) => d.map((x, j) => (j === i ? v : x)))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const lista = [...new Set(destinos.map((d) => d.trim()).filter(Boolean))]
    if (lista.length < 2) return setFormError('Indica pelo menos 2 destinos diferentes.')
    if (!origem.trim()) return setFormError('Indica a origem.')
    if (!/^\d{4}-\d{2}$/.test(mes)) return setFormError('Indica o mês da viagem.')
    setFormError(''); setError(null); setRunning(true)
    abortRef.current = new AbortController()
    const input: CompareInput = { destinos: lista, mes, dias, origem: origem.trim(), perfil: tipo, pessoas, orcamento, moeda: settings.moedaPreferida }
    try {
      const r = await runCompare(input, createProvider(settings), { model: settings.model, onProgress: setProgress, signal: abortRef.current.signal })
      setResult(r)
      setPerfilVista(perfilRankingDe({ tipo }))
      await db.cache.put({ key: CACHE_KEY, value: r, expiresAt: SEM_EXPIRAR })
    } catch (err) {
      if (!(err instanceof LLMError && err.kind === 'cancelled')) setError(err as Error)
    } finally {
      setRunning(false); setProgress('')
    }
  }

  const planear = async (nome: string) => {
    if (!result) return
    const i = result.input
    const trip = createTripObject({
      origem: i.origem, destino: nome, titulo: `Viagem a ${nome}`, flexivel: true, moeda: i.moeda, orcamentoTotal: i.orcamento,
      perfil: { ...defaultProfile, ...settings.perfilPorOmissao, tipo: i.perfil, adultos: Math.max(1, i.pessoas), criancas: 0, idadesCriancas: [] },
      dataInicio: `${i.mes}-01`, dataFim: undefined,
    })
    await saveTrip(trip)
    void capaAutomatica(trip)
    nav(`/viagem/${trip.id}`)
  }

  const r = result
  const ponderado = r ? rankingPonderado(r.data.destinos, perfilVista) : []
  const doLlm = r?.data.rankings[perfilVista] ?? []

  return (
    <div className="space-y-6">
      <PageHeader sobretitulo="Decidir" titulo="Comparar destinos">Põe até cinco destinos lado a lado: custos, clima e o que cada um tem para ti.</PageHeader>
      <form onSubmit={(e) => void submit(e)} className="vidro max-w-3xl space-y-4 rounded-3xl p-5">
        <fieldset className="space-y-2">
          <legend className="font-medium">Destinos (2 a 5)</legend>
          {destinos.map((d, i) => (
            <div key={i} className="flex gap-2">
              <input aria-label={`Destino ${i + 1}`} value={d} onChange={(e) => setDestino(i, e.target.value)} placeholder={['Roma, Itália', 'Lisboa, Portugal', 'Atenas, Grécia'][i] ?? 'Outro destino'} />
              {destinos.length > 2 && <Button type="button" variant="secondary" aria-label={`Remover destino ${i + 1}`} onClick={() => setDestinos((x) => x.filter((_, j) => j !== i))}><Trash2 size={16} /></Button>}
            </div>
          ))}
          {destinos.length < 5 && <Button type="button" variant="secondary" onClick={() => setDestinos((x) => [...x, ''])}><Plus size={16} />Adicionar destino</Button>}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Origem *"><input value={origem} onChange={(e) => setOrigem(e.target.value)} placeholder="Lisboa" /></Field>
          <Field label="Mês da viagem"><input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></Field>
          <Field label="Duração (dias)"><input type="number" min={1} max={60} value={dias} onChange={(e) => setDias(Math.max(1, Number(e.target.value) || 1))} /></Field>
          <Field label="Tipo de viajante">
            <select value={tipo} onChange={(e) => setTipo(e.target.value as CompareInput['perfil'])}>
              <option value="solo">Solo</option><option value="casal">Casal</option><option value="familia">Família</option><option value="amigos">Amigos</option>
            </select>
          </Field>
          <Field label="Nº de pessoas"><input type="number" min={1} max={20} value={pessoas} onChange={(e) => setPessoas(Math.max(1, Number(e.target.value) || 1))} /></Field>
          <Field label={`Orçamento total (${settings.moedaPreferida}, opcional)`}>
            <input type="number" min={0} value={orcamento ?? ''} onChange={(e) => setOrcamento(e.target.value === '' ? undefined : Number(e.target.value))} />
          </Field>
        </div>
        {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
        {noKey && <Card><p className="text-sm">Falta a chave de API. <Link to="/definicoes" className="text-sky-700 dark:text-sky-400 underline">Abrir Definições</Link></p></Card>}
        {running
          ? <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}><X size={16} />Cancelar</Button>
          : <Button type="submit" disabled={noKey}>{r ? <RefreshCw size={16} /> : <Sparkles size={16} />}{r ? 'Comparar de novo' : 'Comparar'}</Button>}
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
          <p className="text-xs text-slate-500">Comparação de {formatDate(r.generatedAt)} · {r.model} · mês {r.input.mes}, {r.input.dias} dia(s)</p>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold">Heatmap por critério</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr><th className="p-2 text-left">Critério</th>{r.data.destinos.map((d) => <th key={d.nome} className="p-2 text-center">{d.nome}</th>)}</tr>
                </thead>
                <tbody>
                  {CRITERIOS.map((c) => (
                    <tr key={c.key}>
                      <th scope="row" className="p-2 text-left font-medium">{c.label}</th>
                      {r.data.destinos.map((d) => (
                        <td key={d.nome} title={d[c.key].resumo} style={{ backgroundColor: corHeat(d[c.key].nota) }} className="p-2 text-center font-semibold text-slate-900">{d[c.key].nota}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="p-2 text-left font-medium">Custo diário / pessoa</th>
                    {r.data.destinos.map((d) => <td key={d.nome} className="p-2 text-center">{d.custoDiarioEstimado.min}–{d.custoDiarioEstimado.max} {d.custoDiarioEstimado.moeda}</td>)}
                  </tr>
                  <tr>
                    <th scope="row" className="p-2 text-left font-medium">Clima real do mês (Open-Meteo)</th>
                    {r.data.destinos.map((d) => {
                      const c = r.clima[d.nome]
                      return <td key={d.nome} className="p-2 text-center">{c ? `${c.tMin}–${c.tMax} °C · ${c.chuvaMm} mm · ${c.diasChuva} dias de chuva` : 'indisponível'}</td>
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">Passa o rato (ou toca) numa nota para ver a justificação. Verde = melhor.</p>
            <details className="text-sm">
              <summary className="cursor-pointer">Ver justificações em texto</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {r.data.destinos.map((d) => (
                  <Card key={d.nome}>
                    <h3 className="font-semibold">{d.nome}</h3>
                    {d.resumo && <p className="text-slate-600 dark:text-slate-300">{d.resumo}</p>}
                    <ul className="mt-1 list-disc pl-5">{CRITERIOS.map((c) => <li key={c.key}><strong>{c.label.replace(' (10 = mais barato)', '')} {d[c.key].nota}/10:</strong> {d[c.key].resumo}</li>)}</ul>
                  </Card>
                ))}
              </div>
            </details>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold">Radar</h2>
            <CompareRadar destinos={r.data.destinos} />
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Rankings</h2>
              <select aria-label="Perfil do ranking" value={perfilVista} onChange={(e) => setPerfilVista(e.target.value as PerfilRankingKey)} className="w-auto">
                {PERFIS_RANKING.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <h3 className="font-semibold">Ranking do assistente — {labelPerfil(perfilVista)}</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {doLlm.map((e) => <li key={e.destino}><strong>{e.destino}</strong> — {e.justificacao}</li>)}
                  {!doLlm.length && <li className="list-none text-slate-500">Sem ranking para este perfil.</li>}
                </ol>
              </Card>
              <Card>
                <h3 className="font-semibold">Ranking ponderado (calculado pela app)</h3>
                <p className="text-xs text-slate-500">Média das notas com pesos próprios para {labelPerfil(perfilVista).toLowerCase()}.</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {ponderado.map((e) => <li key={e.nome}><strong>{e.nome}</strong> — {e.pontos.toFixed(2)} / 10</li>)}
                </ol>
              </Card>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold">Planear uma viagem</h2>
            <div className="flex flex-wrap gap-2">
              {r.data.destinos.map((d) => <Button key={d.nome} onClick={() => void planear(d.nome)}>Planear viagem para {d.nome}</Button>)}
            </div>
            <p className="text-xs text-slate-500">Cria uma viagem nova com a origem, mês, orçamento e perfil desta comparação.</p>
          </section>

          <SourceList sources={r.sources} extra={[METEO, OSM]} />
          <Disclaimer />
        </div>
      )}
    </div>
  )
}
