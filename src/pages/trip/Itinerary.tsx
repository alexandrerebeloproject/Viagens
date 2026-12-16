import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarPlus, Trash2 } from 'lucide-react'
import ModuleRunner from '@/components/ModuleRunner'
import ChooseBox from '@/components/ChooseBox'
import AdicionarEscolha from '@/components/AdicionarEscolha'
import { patchTrip } from '@/lib/db'
import { alternarEscolha, categoriaDeBloco, escolhasDe, procurarEscolha, type Candidato } from '@/lib/escolhas'
import PriceTag, { formatMoneyRange } from '@/components/PriceTag'
import DeepLinkButtons from '@/components/DeepLinkButtons'
import Disclaimer from '@/components/Disclaimer'
import { Bullets, Section } from '@/components/Section'
import { Map } from '@/components/Lazy'
import type { MapMarker } from '@/components/MapView'
import { Button } from '@/components/ui/Button'
import { getYourGuideUrl, mapsDirectionsUrl, monumentUrl, restaurantLinks } from '@/lib/deeplinks'
import { updateModuleData } from '@/lib/db'
import { buildIcs } from '@/lib/export/ics'
import { downloadText } from '@/lib/download'
import { formatDate } from '@/lib/format'
import { custoTotalDias, dataDoDia, deslocacaoTotalMin, diaSobrecarregado, encontrarConflitos, MAX_DESLOCACAO_DIA_MIN } from '@/lib/itineraryView'
import { itineraryDef } from '@/lib/modules/itinerary'
import type { Dia, ItineraryData } from '@/lib/schemas/itinerary'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

function DayView({ dia, trip }: { dia: Dia; trip: Trip }) {
  const data = dataDoDia(trip.dataInicio, dia.numero)
  const desl = deslocacaoTotalMin(dia)
  const sobrecarregado = diaSobrecarregado(dia)
  const conflitos = encontrarConflitos(dia)
  const candidatoBloco = (b: Dia['blocos'][number], numero: number): Candidato => ({ categoria: categoriaDeBloco(b.atividade), nome: b.atividade, money: b.custo, unidade: 'pessoa', dia: numero, link: monumentUrl(b.atividade, trip.destino, b.local.url) })
  const candidatos = dia.blocos.map((b) => candidatoBloco(b, dia.numero))
  const todasEscolhidas = candidatos.length > 0 && candidatos.every((c) => procurarEscolha(trip, c.nome))
  const minhasDoDia = escolhasDe(trip).filter((e) => e.origem === 'manual' && e.dia === dia.numero)
  const escolherTodasDoDia = () => patchTrip(trip.id, (t) => {
    let atual = t
    for (const c of candidatos) {
      const ja = procurarEscolha(atual, c.nome)
      if ((todasEscolhidas && ja) || (!todasEscolhidas && !ja)) atual = { ...atual, escolhas: alternarEscolha(atual, c) }
    }
    return { escolhas: atual.escolhas }
  })
  const markers: MapMarker[] = dia.blocos
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => b.local.lat != null && b.local.lon != null)
    .map(({ b, i }) => ({ id: `${dia.numero}-${i}`, lat: b.local.lat!, lon: b.local.lon!, label: b.atividade, kind: 'atracao' as const, number: i + 1, detail: `${b.hora} · ${b.duracaoMin} min` }))

  const remover = (i: number) =>
    updateModuleData<ItineraryData>(trip.id, 'itinerary', (it) => ({
      ...it, dias: it.dias.map((d) => (d.numero === dia.numero ? { ...d, blocos: d.blocos.filter((_, k) => k !== i) } : d)),
    }))

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Dia {dia.numero} — {dia.tema}</h3>
        <p className="text-sm text-slate-500">{data ? `${formatDate(data)} · ` : ''}Zona: {dia.zona}</p>
        <ul className="mt-2 flex flex-wrap gap-2 text-xs">
          <li className={cn('rounded px-2 py-1', sobrecarregado ? 'bg-red-100 text-red-900' : 'bg-slate-100 dark:bg-slate-700')}>Deslocações: {desl} min</li>
          <li className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-700">Custo do dia: {formatMoneyRange(dia.custoDia)} /pessoa</li>
          <li className="rounded bg-slate-100 px-2 py-1 dark:bg-slate-700">{dia.blocos.length} atividades</li>
        </ul>
      </div>

      {(sobrecarregado || conflitos.length > 0) && (
        <details className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <summary className="flex cursor-pointer items-center gap-2 font-medium"><AlertTriangle size={16} className="shrink-0" />Conflitos deste dia ({conflitos.length + (sobrecarregado ? 1 : 0)})</summary>
          <ul className="mt-2 space-y-1">
            {sobrecarregado && <li>⚠ Dia com muita deslocação ({desl} min; o recomendado é até {MAX_DESLOCACAO_DIA_MIN} min). Considera agrupar as atividades por zona ou escolher um hotel mais central.</li>}
            {conflitos.map((c, i) => <li key={i}>⚠ {c.mensagem}</li>)}
          </ul>
        </details>
      )}

      <ol className="space-y-3 border-l-2 border-sky-300 pl-4" aria-label={`Atividades do dia ${dia.numero}`}>
        {dia.blocos.map((b, i) => (
          <li key={`${b.hora}-${b.atividade}`} className="relative">
            <span className="absolute -left-[27px] flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-xs font-semibold text-white">{i + 1}</span>
            {b.deslocacaoAnterior.minutos > 0 && (
              <p className="mb-1 text-xs text-slate-500">↳ {b.deslocacaoAnterior.minutos} min {b.deslocacaoAnterior.modo}{b.deslocacaoAnterior.custo && <> · <PriceTag money={b.deslocacaoAnterior.custo} /></>}</p>
            )}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium"><span className="tabular-nums">{b.hora}</span> · <a href={monumentUrl(b.atividade, trip.destino, b.local.url)} target="_blank" rel="noopener noreferrer" title="Abrir a página oficial" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{b.atividade}</a></p>
                <p className="text-xs text-slate-500">{b.local.nome}{b.local.bairro ? ` · ${b.local.bairro}` : ''} · {b.duracaoMin} min</p>
              </div>
              <div className="flex items-center gap-2 text-sm">
                {b.custo && <PriceTag money={b.custo} />}
                <button aria-label={`Remover ${b.atividade}`} title="Remover do itinerário" className="text-slate-400 hover:text-red-600" onClick={() => void remover(i)}><Trash2 size={14} /></button>
              </div>
            </div>
            {b.dicaFila && <p className="text-sm text-slate-500">💡 {b.dicaFila}</p>}
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <ChooseBox trip={trip} c={candidatoBloco(b, dia.numero)} />
              {b.reservaNecessaria && (
                <a href={b.linkReserva && /^https?:\/\//.test(b.linkReserva) ? b.linkReserva : getYourGuideUrl(`${b.atividade} ${trip.destino}`)} target="_blank" rel="noopener noreferrer"
                  className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 underline">reservar antes ↗</a>
              )}
              {i > 0 && <a className="text-sky-700 dark:text-sky-400 underline" target="_blank" rel="noopener noreferrer" href={mapsDirectionsUrl(dia.blocos[i - 1].local.nome || dia.blocos[i - 1].atividade, b.local.nome || b.atividade, b.deslocacaoAnterior.modo === 'a pé' ? 'walking' : 'transit')}>Como chegar</a>}
            </p>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-start gap-3">
        <Button variant="secondary" onClick={() => void escolherTodasDoDia()}>{todasEscolhidas ? 'Tirar todas as atividades do dia das minhas escolhas' : 'Escolher todas as atividades do dia'}</Button>
        <AdicionarEscolha trip={trip} categoria="atividade" dia={dia.numero} rotulo={`Adicionar atividade minha ao dia ${dia.numero}`} />
      </div>
      {minhasDoDia.length > 0 && (
        <Section title="Adicionadas por ti neste dia">
          <ul className="space-y-1 text-sm">{minhasDoDia.map((e) => <li key={e.id}>{e.nome}{e.preco > 0 && <> · {e.preco} {e.moeda}</>}{e.reservado && <span className="ml-1 rounded bg-green-100 px-1.5 text-xs text-green-900">reservado</span>}</li>)}</ul>
        </Section>
      )}

      <Section title="Mapa do dia"><Map markers={markers} route /></Section>

      <div className="grid gap-3 sm:grid-cols-2">
        {(['almoco', 'jantar'] as const).map((ref) => (
          <Section key={ref} title={ref === 'almoco' ? 'Almoço sugerido' : 'Jantar sugerido'}>
            {dia.restaurantes[ref].length === 0 && <p className="text-sm text-slate-500">Sem sugestões.</p>}
            <ul className="space-y-2 text-sm">
              {dia.restaurantes[ref].map((r) => (
                <li key={r.nome}><strong>{r.nome}</strong>{r.tipo && ` · ${r.tipo}`}{r.precoMedio && <> · <PriceTag money={r.precoMedio} /></>} <ChooseBox trip={trip} c={{ categoria: 'restaurante', nome: r.nome, money: r.precoMedio, unidade: 'pessoa', dia: dia.numero }} />
                  <DeepLinkButtons links={restaurantLinks(`${r.nome} ${trip.destino}`)} /></li>
              ))}
            </ul>
          </Section>
        ))}
      </div>

      {dia.fotografia.length > 0 && (
        <Section title="Sugestões para fotografia">
          <ul className="space-y-1 text-sm">{dia.fotografia.map((f) => <li key={f.local}>📷 <strong>{f.local}</strong> — melhor às {f.melhorHora}. {f.dica}</li>)}</ul>
        </Section>
      )}
      <Section title="Se chover"><Bullets items={dia.planoChuva} empty="Sem alternativa indicada." /></Section>
    </div>
  )
}

function Content({ d, trip }: { d: ItineraryData; trip: Trip }) {
  const [params] = useSearchParams()
  const diaPedido = Number(params.get('dia'))
  const [sel, setSel] = useState(d.dias.some((x) => x.numero === diaPedido) ? diaPedido : d.dias[0]?.numero ?? 1)
  const [diaAnterior, setDiaAnterior] = useState(diaPedido)
  if (diaPedido !== diaAnterior) { setDiaAnterior(diaPedido); if (d.dias.some((x) => x.numero === diaPedido)) setSel(diaPedido) }
  const dia = d.dias.find((x) => x.numero === sel) ?? d.dias[0]
  const total = custoTotalDias(d)
  const moeda = d.dias[0]?.custoDia.moeda ?? trip.moeda

  const exportar = () => {
    if (!trip.dataInicio) return
    downloadText(buildIcs({ tripId: trip.id, titulo: trip.titulo, dataInicio: trip.dataInicio, itinerario: d, reservas: trip.bookings }), `${trip.destino.replace(/[^\w-]+/g, '_')}-itinerario.ics`, 'text/calendar;charset=utf-8')
  }

  return (
    <div className="space-y-4">
      <Section title="Visão geral">
        {d.hotelBase && <p className="text-sm"><strong>Base:</strong> {d.hotelBase.nome} — <span className="text-slate-500">{d.hotelBase.motivo}</span></p>}
        {d.resumo && <p className="text-sm">{d.resumo}</p>}
        <p className="text-sm"><strong>Custo total estimado:</strong> {formatMoneyRange({ ...total, moeda })} por pessoa (atividades e refeições)</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={!trip.dataInicio} onClick={exportar}><CalendarPlus size={16} />Exportar calendário (.ics)</Button>
          {!trip.dataInicio && <span className="text-xs text-slate-500">Define a data de início da viagem para exportar.</span>}
        </div>
      </Section>

      <div role="tablist" aria-label="Dias" className="flex gap-2 overflow-x-auto pb-1">
        {d.dias.map((x) => (
          <button key={x.numero} role="tab" aria-selected={x.numero === dia?.numero} onClick={() => setSel(x.numero)}
            className={cn('whitespace-nowrap rounded-full px-3 py-1 text-sm', x.numero === dia?.numero ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700', diaSobrecarregado(x) && 'ring-2 ring-red-400')}>
            Dia {x.numero}{diaSobrecarregado(x) ? ' ⚠' : ''}
          </button>
        ))}
      </div>
      {dia ? <DayView dia={dia} trip={trip} /> : <p className="text-sm text-slate-500">Sem dias no itinerário.</p>}
      <Disclaimer>Horários, preços e dias de abertura são estimativas: confirma-os nos sites oficiais antes de reservar. As deslocações são calculadas pela app (a pé ou estimativa de transportes públicos).</Disclaimer>
    </div>
  )
}

export default function Itinerary({ trip }: { trip: Trip }) {
  return (
    <ModuleRunner trip={trip} def={itineraryDef} title="Melhor itinerário">
      {(d) => <Content d={d} trip={trip} />}
    </ModuleRunner>
  )
}
