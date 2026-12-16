import { Link, useNavigate } from 'react-router-dom'
import { confirmar } from '@/lib/dialogs'
import { concluirRoteiro, novosDoRoteiro } from '@/lib/planoFinal'
import { useLiveQuery } from 'dexie-react-hooks'
import { CheckCheck, AlertTriangle, CheckCircle2, Circle, Rocket } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Section } from '@/components/Section'
import { db } from '@/lib/db'
import { formatDate, formatMoney } from '@/lib/format'
import { sortHotels } from '@/lib/hotelsView'
import { PASSOS } from '@/lib/orchestrator'
import { noitesEtapa, pernas, totaisRoteiro } from '@/lib/roteiro'
import type { ConnectionsData } from '@/lib/schemas/connections'
import type { HotelsData } from '@/lib/schemas/hotels'
import type { OverviewData } from '@/lib/schemas/overview'
import { estadoDosModulos } from '@/lib/summary'
import type { Trip } from '@/lib/types'
import { useGeneration } from '@/store/generationStore'
import { useSettings } from '@/store/settingsStore'
import { MODO_LIGACAO } from './Ligacoes'

const link = 'text-sky-700 dark:text-sky-400 underline'

export function useFilhas(pai: Trip): Trip[] {
  const filhas = useLiveQuery(() => db.trips.filter((t) => t.filhaDe === pai.id).toArray(), [pai.id])
  return (pai.etapas ?? []).flatMap((e) => filhas?.find((f) => f.id === e.tripId) ?? [])
}

export function GerarRoteiroButton({ pai, pausaMs }: { pai: Trip; pausaMs?: number }) {
  const apiKey = useSettings((s) => s.settings.apiKey)
  const gerar = useGeneration((g) => g.gerarRoteiro)
  const aCorrer = useGeneration((g) => !!g.roteiros[pai.id]?.running)
  const filhas = useFilhas(pai)
  const faltam = filhas.reduce((n, f) => n + estadoDosModulos(f).filter((l) => l.estado !== 'gerado').length, 0) + (pai.modules.connections ? 0 : 1)
  return (
    <Button disabled={!apiKey.trim() || aCorrer || faltam === 0} title={!apiKey.trim() ? 'Falta a chave de API' : undefined}
      onClick={async () => { if (await confirmar(`Isto gera o que falta em todas as cidades e as ligações entre elas: até ${faltam} pedido(s) ao modelo, um de cada vez e com pausa (pode demorar vários minutos e gastar quota gratuita). Continuar?`)) void gerar(pai, { pauseMs: pausaMs }) }}>
      <Rocket size={16} />{faltam === 0 ? 'Tudo gerado' : 'Gerar roteiro completo'}
    </Button>
  )
}

export default function Roteiro({ trip, pausaMs }: { trip: Trip; pausaMs?: number }) {
  const filhas = useFilhas(trip)
  const t = totaisRoteiro(trip, filhas)
  const con = trip.modules.connections?.data as ConnectionsData | undefined
  const legs = pernas(trip)
  const erro = useGeneration((g) => g.roteiros[trip.id]?.erro)
  const nav = useNavigate()
  const novos = useLiveQuery(() => novosDoRoteiro(trip).then((l) => l.length), [trip, filhas])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Roteiro</h2>
        <GerarRoteiroButton pai={trip} pausaMs={pausaMs} />
      </div>
      {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
      <p className="text-sm text-slate-600 dark:text-slate-300">{trip.origem} → {trip.etapas!.map((e) => e.cidade).join(' → ')}{trip.regresso ? ` → ${trip.origem}` : ''} · {formatDate(trip.dataInicio)} – {formatDate(trip.dataFim)}. Cada cidade tem o seu próprio plano completo (hotéis, transportes, atrações, itinerário…); abre-a para gerar ou escolher.</p>

      <ol className="space-y-3">
        {trip.etapas!.map((e, i) => {
          const f = filhas.find((x) => x.id === e.tripId)
          const linhas = f ? estadoDosModulos(f) : []
          const prontos = linhas.filter((l) => l.estado === 'gerado').length
          const hoteis = (f?.modules.hotels?.data as HotelsData | undefined)?.hoteis
          const ov = f?.modules.overview?.data as OverviewData | undefined
          const atracoes = ov?.extras?.atracoes?.slice(0, 5).map((a) => a.nome)
          return (
            <li key={e.id}>
              <Card className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{i + 1}. {e.cidade}</h3>
                    <p className="text-sm text-slate-500">Dias {e.diaInicio}–{e.diaFim} · {noitesEtapa(e)} noite(s){f?.dataInicio ? ` · ${formatDate(f.dataInicio)} – ${formatDate(f.dataFim)}` : ''}</p>
                  </div>
                  <span className="flex items-center gap-1 text-sm">{prontos === PASSOS.length ? <CheckCircle2 size={16} className="text-green-600" /> : prontos ? <AlertTriangle size={16} className="text-amber-600" /> : <Circle size={16} className="text-slate-400" />}{prontos}/{PASSOS.length} módulos</span>
                </div>
                {hoteis?.length ? <p className="text-sm"><strong>Hotéis (melhor qualidade/preço):</strong> {sortHotels(hoteis, 'qualidadePreco').slice(0, 3).map((h) => `${h.nome} (${formatMoney((h.precoMedioNoite.min + h.precoMedioNoite.max) / 2, h.precoMedioNoite.moeda)}/noite)`).join('; ')}</p> : <p className="text-sm text-slate-500">Hotéis por gerar.</p>}
                {atracoes?.length ? <p className="text-sm"><strong>Para ver:</strong> {atracoes.join(', ')}</p> : null}
                {f && (
                  <p className="flex flex-wrap gap-x-3 text-sm">
                    {[['', 'Resumo'], ['planeador', 'Planeador'], ['hoteis', 'Hotéis'], ['transportes', 'Transportes'], ['experiencias', 'Experiências'], ['itinerario', 'Itinerário'], ['orcamento', 'Orçamento'], ['escolhas', 'Minhas escolhas']].map(([r, l]) => <Link key={r} className={link} to={`/viagem/${f.id}/${r}`}>{l}</Link>)}
                  </p>
                )}
              </Card>
            </li>
          )
        })}
      </ol>

      <Section title="Como ir de uma cidade para a outra">
        <ul className="space-y-1 text-sm">
          {legs.map((p, i) => {
            const l = con?.pernas.find((x) => x.de === p.de && x.para === p.para) ?? con?.pernas[i]
            const o = l?.opcoes.find((x) => x.modo === l.recomendada)
            return <li key={`${p.de}-${p.para}-${i}`}>Dia {p.dia} · <strong>{p.de} → {p.para}</strong>{l && o ? <>: {MODO_LIGACAO[l.recomendada]} recomendado ({o.duracaoHoras.toFixed(1)} h porta a porta, {formatMoney((o.precoPorPessoa.min + o.precoPorPessoa.max) / 2, o.precoPorPessoa.moeda)}/pessoa)</> : ' — por gerar'}</li>
          })}
        </ul>
        <p className="mt-2 text-sm"><Link className={link} to={`/viagem/${trip.id}/ligacoes`}>Comparar avião e comboio em detalhe</Link></p>
      </Section>

      <Card className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">{trip.planoFinal
          ? <>Já tens um <Link className={link} to={`/em-viagem/${trip.id}`}>plano final do roteiro</Link>. {novos ? `Há ${novos} item(ns) novo(s) por acrescentar (o que já lá está não é alterado).` : 'Está tudo acrescentado.'}</>
          : 'Quando tiveres escolhido hotéis, atividades e ligações, conclui o plano: junta todas as cidades e as viagens entre elas na aba «Em viagem» (editável à mão, com os teus bilhetes e faturas).'}</p>
        {(!trip.planoFinal || !!novos) && <Button onClick={async () => { await concluirRoteiro(trip.id); nav(`/em-viagem/${trip.id}`) }}><CheckCheck size={16} />{trip.planoFinal ? 'Acrescentar ao plano final' : 'Concluir plano do roteiro'}</Button>}
      </Card>

      <Section title="Custo estimado do roteiro">
        <ul className="text-sm">
          {t.cidades.map((c) => <li key={c.cidade}>{c.cidade}: {c.valor != null ? formatMoney(c.valor, trip.moeda) : 'gera o Orçamento da cidade'}</li>)}
          <li>Ligações recomendadas: {t.ligacoes != null ? formatMoney(t.ligacoes, trip.moeda) : 'por gerar'}</li>
          <li className="mt-1 font-semibold">Total estimado: {formatMoney(t.total, trip.moeda)}{!t.completo && ' (incompleto)'}{trip.orcamentoTotal ? ` · orçamento ${formatMoney(trip.orcamentoTotal, trip.moeda)}` : ''}</li>
        </ul>
        <p className="mt-1 text-xs text-slate-500">Estimativa intermédia. O orçamento de cada cidade pode já incluir parte da viagem de chegada, por isso a soma pode contar algum transporte duas vezes.</p>
      </Section>
    </div>
  )
}
