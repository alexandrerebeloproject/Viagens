import { CalendarDays, CheckCheck, CheckCircle2, Trash2, Users, Wallet } from 'lucide-react'
import { Stat } from '@/components/ui/Stat'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { concluirPlano, escolhasNovas } from '@/lib/planoFinal'
import AdicionarEscolha from '@/components/AdicionarEscolha'
import Disclaimer from '@/components/Disclaimer'
import { Section } from '@/components/Section'
import { Card } from '@/components/ui/Card'
import { total as totalOrcamento } from '@/lib/budget'
import { patchTrip } from '@/lib/db'
import { CATEGORIAS_ESCOLHA, CATEGORIA_ESCOLHA, UNIDADE_LABEL, ajustarPreco, atualizarEscolha, escolhasDe, marcarReservado, resumoEscolhas, totalEscolha } from '@/lib/escolhas'
import { formatMoney } from '@/lib/format'
import type { BudgetData } from '@/lib/schemas/budget'
import type { Escolha, Trip, UnidadePreco } from '@/lib/types'
import { cn } from '@/lib/utils'

const guardar = (trip: Trip, fn: (l: Escolha[]) => Escolha[]) => patchTrip(trip.id, (t) => ({ escolhas: fn(t.escolhas ?? []) }))

const ICONES_KPI = [Wallet, Users, CalendarDays, CheckCircle2]
function Kpi({ rotulo, valor, sub }: { rotulo: string; valor: string; sub?: string }) {
  const i = [...rotulo].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 4
  return <Stat rotulo={rotulo} valor={valor} sub={sub} icone={ICONES_KPI[i]} indice={i} />
}

function Linha({ e, trip }: { e: Escolha; trip: Trip }) {
  const unidades = Object.keys(UNIDADE_LABEL) as UnidadePreco[]
  return (
    <li className={cn('space-y-2 rounded-xl border p-3', e.reservado ? 'border-green-500 bg-green-50/60 dark:bg-green-950/30' : 'border-slate-200 dark:border-slate-700')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">
            {e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2">{e.nome}</a> : e.nome}
            <span className={cn('ml-2 rounded px-1.5 py-0.5 text-xs font-normal', e.origem === 'manual' ? 'bg-violet-100 text-violet-900' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200')}>{e.origem === 'manual' ? 'minha' : 'sugerida'}</span>
            {e.dia != null && <span className="ml-1 rounded bg-sky-100 px-1.5 py-0.5 text-xs font-normal text-sky-900">dia {e.dia}</span>}
          </p>
          {e.estimativa && <p className="text-xs text-slate-500">Estimativa da app: {e.estimativa.min}–{e.estimativa.max} {e.moeda} ({UNIDADE_LABEL[e.unidade]}){e.precoAjustado && ' · preço ajustado por ti'}</p>}
          {e.notas && <p className="text-xs text-slate-500">{e.notas}</p>}
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium">
            <input type="checkbox" aria-label={`Já reservado: ${e.nome}`} checked={e.reservado} onChange={(ev) => { const v = ev.target.checked; void guardar(trip, (l) => marcarReservado(l, e.id, v)) }} />
            Já reservado
          </label>
          <button type="button" aria-label={`Remover ${e.nome} das escolhas`} title="Remover das minhas escolhas" className="text-slate-400 hover:text-red-600" onClick={() => void guardar(trip, (l) => l.filter((x) => x.id !== e.id))}><Trash2 size={16} /></button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="space-y-0.5">Preço ({e.moeda})
          <input key={`${e.id}-${e.preco}`} type="number" min={0} step="any" aria-label={`Preço de ${e.nome}`} className="w-28" defaultValue={e.preco}
            onBlur={(ev) => { const v = Number(ev.target.value); if (Number.isFinite(v) && v !== e.preco) void guardar(trip, (l) => ajustarPreco(l, e.id, v)) }} />
        </label>
        <label className="space-y-0.5">Preço…
          <select aria-label={`Unidade de ${e.nome}`} className="w-auto" value={e.unidade} onChange={(ev) => { const v = ev.target.value as UnidadePreco; void guardar(trip, (l) => atualizarEscolha(l, e.id, { unidade: v })) }}>
            {unidades.map((u) => <option key={u} value={u}>{UNIDADE_LABEL[u]}</option>)}
          </select>
        </label>
        <label className="space-y-0.5">{e.unidade === 'noite' ? 'Noites' : 'Quantidade'}
          <input key={`${e.id}-q${e.quantidade}`} type="number" min={1} aria-label={`Quantidade de ${e.nome}`} className="w-20" defaultValue={e.quantidade}
            onBlur={(ev) => { const v = Math.max(1, Math.round(Number(ev.target.value) || 1)); if (v !== e.quantidade) void guardar(trip, (l) => atualizarEscolha(l, e.id, { quantidade: v })) }} />
        </label>
        <p className="ml-auto text-right"><span className="block text-xs text-slate-500">Total para o grupo</span><strong data-testid={`total-${e.nome}`}>{e.moeda === trip.moeda ? formatMoney(totalEscolha(e, trip), trip.moeda) : `${totalEscolha(e, trip)} ${e.moeda}`}</strong></p>
      </div>
      {e.moeda !== trip.moeda && <p className="text-xs text-amber-700">Moeda diferente da da viagem ({trip.moeda}): não entra nos totais.</p>}
    </li>
  )
}

export default function Choices({ trip }: { trip: Trip }) {
  const nav = useNavigate()
  const lista = escolhasDe(trip)
  const novas = escolhasNovas(trip).length
  const r = resumoEscolhas(trip)
  const orc = trip.modules.budget?.data as BudgetData | undefined
  const sugerido = orc ? totalOrcamento(orc, 'intermedio') : undefined
  const moeda = trip.moeda
  const pessoas = Math.max(1, trip.perfil.adultos + trip.perfil.criancas)

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Minhas escolhas</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">Aqui está <strong>o teu plano</strong>: só o que marcaste com «Escolher» nas outras páginas ou adicionaste à mão. Os valores e estatísticas abaixo contam apenas estas escolhas. Quando comprares algo, marca «Já reservado».</p>
      <AdicionarEscolha trip={trip} />
      {lista.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">{trip.planoFinal
            ? <>Já tens um <Link className="underline" to={`/em-viagem/${trip.id}`}>plano final</Link>. {novas > 0 ? `Há ${novas} escolha(s) nova(s) que podes acrescentar (o que já lá está não é alterado).` : 'Está tudo acrescentado.'}</>
            : 'Quando estiveres satisfeito, conclui o plano: fica numa aba «Em viagem» (só editável à mão), onde guardas bilhetes e faturas.'}</p>
          {(!trip.planoFinal || novas > 0) && <Button onClick={async () => { await concluirPlano(trip.id); nav(`/em-viagem/${trip.id}`) }}><CheckCheck size={16} />{trip.planoFinal ? 'Acrescentar ao plano final' : 'Concluir plano'}</Button>}
        </Card>
      )}

      {lista.length === 0 ? (
        <Card className="space-y-2 text-sm">
          <p><strong>Ainda não escolheste nada.</strong> Nas páginas <Link className="underline" to="../hoteis">Hotéis</Link>, <Link className="underline" to="../transportes">Transportes</Link>, <Link className="underline" to="../experiencias">Experiências</Link>, <Link className="underline" to="../itinerario">Itinerário</Link> e <Link className="underline" to="../planeador">Planeador</Link> marca a caixa «Escolher» nas opções que queres. Também podes adicionar opções tuas com o botão acima.</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi rotulo="Total das minhas escolhas" valor={formatMoney(r.total, moeda)} sub={`${r.n} opção(ões) · ${formatMoney(r.porPessoa, moeda)} por pessoa (${pessoas})`} />
            <Kpi rotulo="Por dia" valor={formatMoney(r.porDia, moeda)} sub="média ao longo da viagem" />
            <Kpi rotulo="Já reservado" valor={formatMoney(r.reservadoValor, moeda)} sub={`${r.nReservadas} de ${r.n} tratadas`} />
            <Kpi rotulo="Por reservar" valor={formatMoney(r.porReservarValor, moeda)} sub={`${r.nPorReservar} opção(ões)`} />
          </div>

          <Section title="Comparação com o orçamento">
            <ul className="space-y-1 text-sm">
              <li>As tuas escolhas: <strong>{formatMoney(r.total, moeda)}</strong></li>
              {sugerido != null && <li>Estimativa do Orçamento (cenário intermédio, tudo o que a app sugeriu): <strong>{formatMoney(sugerido, moeda)}</strong>{sugerido > 0 && <> — as tuas escolhas são {Math.round((r.total / sugerido) * 100)} % disso</>}</li>}
              {trip.orcamentoTotal != null && <li>O teu orçamento: <strong>{formatMoney(trip.orcamentoTotal, moeda)}</strong> — {r.total <= trip.orcamentoTotal ? `sobram ${formatMoney(trip.orcamentoTotal - r.total, moeda)}` : <span className="text-red-600">excedes em {formatMoney(r.total - trip.orcamentoTotal, moeda)}</span>}</li>}
            </ul>
            <p className="text-xs text-slate-500">{r.estimadoPct} % do valor ainda é a estimativa da app: edita o preço de cada opção quando souberes o real. Falta contar o que ainda não escolheste (ex.: voos, seguros, compras).</p>
            {r.semPreco > 0 && <p role="note" className="text-xs text-amber-700">{r.semPreco} escolha(s) sem preço: não somam nada até lhes dares um valor.</p>}
            {r.moedaDiferente > 0 && <p className="text-xs text-amber-700">{r.moedaDiferente} escolha(s) noutra moeda não entram nos totais.</p>}
          </Section>

          <Section title="Por categoria">
            <ul className="space-y-2">
              {r.porCategoria.map((c) => (
                <li key={c.categoria} className="text-sm">
                  <div className="flex justify-between"><span>{CATEGORIA_ESCOLHA[c.categoria]} ({c.n})</span><span className="font-medium">{formatMoney(c.total, moeda)} · {c.pct} %</span></div>
                  <div className="h-2 overflow-hidden rounded bg-slate-200 dark:bg-slate-700"><div className="h-full rounded bg-sky-600" style={{ width: `${c.pct}%` }} /></div>
                </li>
              ))}
            </ul>
          </Section>

          {CATEGORIAS_ESCOLHA.map((cat) => {
            const doGrupo = lista.filter((e) => e.categoria === cat)
            if (!doGrupo.length) return null
            return (
              <Section key={cat} title={`${CATEGORIA_ESCOLHA[cat]} (${doGrupo.length})`}>
                <ul className="space-y-3">{[...doGrupo].sort((a, b) => (a.dia ?? 99) - (b.dia ?? 99) || a.nome.localeCompare(b.nome)).map((e) => <Linha key={e.id} e={e} trip={trip} />)}</ul>
              </Section>
            )
          })}
        </>
      )}
      <Disclaimer>O total junta as tuas escolhas com as estimativas da app (ou os preços que ajustaste). Hotéis contam por noite e por quarto (1 quarto por cada 2 adultos); o resto, por pessoa ou para o grupo, conforme indicado em cada linha.</Disclaimer>
    </div>
  )
}
