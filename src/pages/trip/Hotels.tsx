import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, CalendarSearch, Heart, Search, X } from 'lucide-react'
import PreferenciasBusca from '@/components/PreferenciasBusca'
import ModuleRunner from '@/components/ModuleRunner'
import PriceTag from '@/components/PriceTag'
import ChooseBox from '@/components/ChooseBox'
import ProcurarHotel from '@/components/ProcurarHotel'
import DeepLinkButtons from '@/components/DeepLinkButtons'
import Disclaimer from '@/components/Disclaimer'
import { Bullets, Section } from '@/components/Section'
import { Button } from '@/components/ui/Button'
import { Map } from '@/components/Lazy'
import type { MapMarker } from '@/components/MapView'
import { patchTrip } from '@/lib/db'
import { bookingUrl, expediaUrl, googleHotelsUrl, hotelPaginaUrl, hotelsComUrl, mapsSearchUrl, tripAdvisorUrl, tripLinkParams, trivagoUrl } from '@/lib/deeplinks'
import { noitesDa, quartosDa } from '@/lib/escolhas'
import { formatMoney } from '@/lib/format'
import {
  alternarGuardado, bairroDe, estaGuardado, filtrarHoteis, findHotel, juntarHistorico, nota10, precoDeTrip, precoVisto, rotuloNota,
  sortHotels, tendencia, PERTO_OPCOES, tipoDe, totalEstadia, type HotelFiltros, type HotelSort,
} from '@/lib/hotelsView'
import { midMoney } from '@/lib/money'
import { hotelsDef } from '@/lib/modules/hotels'
import { preferenciasDe } from '@/lib/preferencias'
import { norm } from '@/lib/nomes'
import type { Hotel, HotelsData } from '@/lib/schemas/hotels'
import type { OverviewData } from '@/lib/schemas/overview'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const SORTS: [HotelSort, string][] = [['preco', 'Preço'], ['avaliacao', 'Avaliação'], ['qualidadePreco', 'Qualidade/preço'], ['categoria', 'Categoria'], ['distancia', 'Mais perto das atrações']]
const RANKINGS = [['avaliacoes', 'Avaliações'], ['melhorPreco', 'Melhor preço'], ['familias', 'Famílias'], ['casais', 'Casais']] as const
const MAX_COMPARAR = 4

export const idHotel = (nome: string) => `hotel-${norm(nome).replace(/ /g, '-')}`
const vazio = (l: string[]) => !l.length || l.every((x) => /não disponível/i.test(x))

function NotaBadge({ h }: { h: Hotel }) {
  if (!h.avaliacao) return null
  const n = nota10(h)
  return (
    <span className="inline-flex items-center gap-1.5 text-sm" title={`Fonte: ${h.avaliacao.fonte}`}>
      <span className="rounded-md rounded-bl-none bg-sky-800 px-1.5 py-0.5 text-xs font-bold text-white">{n.toFixed(1).replace('.', ',')}</span>
      <span className="font-medium">{rotuloNota(n)}</span>
      {h.avaliacao.numAvaliacoes ? <span className="text-xs text-slate-500 dark:text-slate-400">· {h.avaliacao.numAvaliacoes.toLocaleString('pt-PT')} avaliações</span> : null}
    </span>
  )
}

function PrecoVistoInput({ trip, nome }: { trip: Trip; nome: string }) {
  const atual = precoVisto(trip, nome)
  const [v, setV] = useState(atual != null ? String(atual) : '')
  const guardar = (txt: string) => {
    const n = Number(txt.replace(',', '.'))
    void patchTrip(trip.id, (t) => {
      const mapa = { ...(t.precosVistos ?? {}) }
      if (!txt.trim() || !Number.isFinite(n) || n <= 0) delete mapa[nome]
      else mapa[nome] = { valor: n, em: new Date().toISOString() }
      return { precosVistos: mapa }
    })
  }
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
      Vi o preço real
      <input type="number" min={0} inputMode="decimal" value={v} placeholder={`€/noite`} aria-label={`Preço real por noite de ${nome}`}
        className="!w-24 !px-2 !py-1 !text-xs" onChange={(e) => setV(e.target.value)} onBlur={(e) => guardar(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
    </label>
  )
}

function HotelCard({ h, trip, ativo, onHover, comparar, onComparar, podeComparar }: {
  h: Hotel; trip: Trip; ativo: boolean; onHover: (id?: string) => void; comparar: boolean; onComparar: () => void; podeComparar: boolean
}) {
  const lp = { ...tripLinkParams(trip), destino: `${h.nome}, ${trip.destino}` }
  const noites = noitesDa(trip), quartos = quartosDa(trip)
  const visto = precoVisto(trip, h.nome)
  const porNoite = visto ?? midMoney(h.precoMedioNoite)
  const guardado = estaGuardado(trip, h.nome)
  const tend = tendencia(trip.historicoPrecos, h.nome)
  const id = idHotel(h.nome)
  return (
    <li id={id} onMouseEnter={() => onHover(id)} onMouseLeave={() => onHover(undefined)}
      className={cn('scroll-mt-28 rounded-xl border bg-white/60 p-4 transition dark:bg-slate-900/40', ativo ? 'border-sky-500 ring-2 ring-sky-400/50' : 'border-slate-200 dark:border-slate-700')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold">
            <a href={hotelPaginaUrl(h.nome, tripLinkParams(trip))} target="_blank" rel="noopener noreferrer" title="Abrir a ficha deste hotel no Google Hotéis, com as datas da viagem" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{h.nome}</a>{' '}
            <span className="text-sm font-normal text-amber-600" aria-label={`${h.categoria} estrelas`}>{h.categoria > 0 ? '★'.repeat(h.categoria) : ''}</span>
          </h4>
          <p className="text-sm text-slate-500 dark:text-slate-400">{[tipoDe(h), bairroDe(h) ?? h.localizacao.morada].filter(Boolean).join(' · ') || '—'}</p>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
            {h.pequenoAlmoco && <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-800 dark:bg-green-950 dark:text-green-200">Pequeno-almoço incluído</span>}
            {h.cancelamentoGratis && <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-800 dark:bg-green-950 dark:text-green-200">Cancelamento gratuito</span>}
          </div>
        </div>
        <div className="text-right text-sm">
          <NotaBadge h={h} />
          <p className="mt-1"><PriceTag money={h.precoMedioNoite} /><span className="text-xs text-slate-500"> /noite</span>
            {tend != null && tend !== 0 && <span className={cn('ml-1 inline-flex items-center text-xs', tend > 0 ? 'text-red-600' : 'text-green-600')} title="Variação desde a geração anterior">
              {tend > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{formatMoney(Math.abs(tend), h.precoMedioNoite.moeda)}</span>}
          </p>
          {porNoite != null && porNoite > 0 && (
            <p className="text-base font-semibold" title={`${noites} noite(s) × ${quartos} quarto(s)`}>
              {formatMoney(totalEstadia(porNoite, noites, quartos), h.precoMedioNoite.moeda)}
              <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">total · {noites} noite(s), {quartos} quarto(s){visto != null ? ' · preço que viste' : ''}</span>
            </p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">Qualidade/preço {h.relacaoQualidadePreco}/10</p>
        </div>
      </div>
      {(!vazio(h.vantagens) || !vazio(h.desvantagens)) && (
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          {!vazio(h.vantagens) && <div><p className="font-medium text-green-700 dark:text-green-400">Vantagens</p><Bullets items={h.vantagens} /></div>}
          {!vazio(h.desvantagens) && <div><p className="font-medium text-red-700 dark:text-red-400">Desvantagens</p><Bullets items={h.desvantagens} /></div>}
        </div>
      )}
      {h.acessoTransportes && <p className="mt-2 text-sm"><strong>Transportes:</strong> {h.acessoTransportes}</p>}
      {h.distanciaAtracoes.length > 0 && (
        <p className="text-sm"><strong>A pé:</strong> {h.distanciaAtracoes.map((d) => `${d.atracao} (${d.minutosAPe} min, ${d.km} km)`).join(' · ')}</p>
      )}
      {h.perfilIdeal.length > 0 && <p className="text-sm"><strong>Perfil ideal:</strong> {h.perfilIdeal.join(', ')}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={guardado} aria-label={guardado ? `Retirar ${h.nome} dos guardados` : `Guardar ${h.nome}`}
          onClick={() => void patchTrip(trip.id, (t) => ({ guardados: alternarGuardado(t, h.nome) }))}
          className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', guardado ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200' : 'border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200')}>
          <Heart size={13} className={guardado ? 'fill-current' : ''} />{guardado ? 'Guardado' : 'Guardar'}
        </button>
        <ChooseBox trip={trip} c={{ categoria: 'hotel', nome: h.nome, money: visto != null ? { min: visto, max: visto, moeda: h.precoMedioNoite.moeda } : h.precoMedioNoite, unidade: 'noite', link: bookingUrl(lp) }} />
        <label className={cn('inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-2.5 py-0.5 text-xs font-medium dark:border-slate-600', !comparar && !podeComparar && 'opacity-50')}>
          <input type="checkbox" checked={comparar} disabled={!comparar && !podeComparar} onChange={onComparar} aria-label={`Comparar ${h.nome}`} />Comparar
        </label>
        <PrecoVistoInput trip={trip} nome={h.nome} />
      </div>
      <div className="mt-3">
        <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">Ver preço em:</p>
        <DeepLinkButtons links={[
          { id: 'b', label: 'Booking.com', url: bookingUrl(lp) },
          { id: 'tv', label: 'Trivago', url: trivagoUrl(lp) },
          { id: 'g', label: 'Google Hotéis', url: googleHotelsUrl(lp) },
          { id: 'e', label: 'Expedia', url: expediaUrl(lp) },
          { id: 'hc', label: 'Hotels.com', url: hotelsComUrl(lp) },
          { id: 't', label: 'TripAdvisor', url: tripAdvisorUrl(`${h.nome} ${trip.destino}`) },
          { id: 'm', label: 'Mapa', url: mapsSearchUrl(`${h.nome}, ${trip.destino}`) },
        ]} />
      </div>
    </li>
  )
}

function Comparacao({ hoteis, trip, onFechar, onTirar }: { hoteis: Hotel[]; trip: Trip; onFechar: () => void; onTirar: (nome: string) => void }) {
  const precoDe = precoDeTrip(trip)
  const linhas: [string, (h: Hotel) => ReactNode][] = [
    ['Preço/noite', (h) => <PriceTag money={h.precoMedioNoite} />],
    ['Total da estadia', (h) => { const p = precoDe(h); return p ? formatMoney(totalEstadia(p, noitesDa(trip), quartosDa(trip)), h.precoMedioNoite.moeda) : '—' }],
    ['Nota', (h) => (h.avaliacao ? `${nota10(h).toFixed(1).replace('.', ',')} ${rotuloNota(nota10(h))}` : '—')],
    ['Estrelas', (h) => (h.categoria ? '★'.repeat(h.categoria) : '—')],
    ['Qualidade/preço', (h) => `${h.relacaoQualidadePreco}/10`],
    ['Localização', (h) => bairroDe(h) ?? '—'],
    ['Pequeno-almoço', (h) => (h.pequenoAlmoco == null ? '—' : h.pequenoAlmoco ? 'Incluído' : 'Não')],
    ['Cancelamento grátis', (h) => (h.cancelamentoGratis == null ? '—' : h.cancelamentoGratis ? 'Sim' : 'Não')],
    ['Transportes', (h) => h.acessoTransportes || '—'],
    ['A pé', (h) => h.distanciaAtracoes.map((d) => `${d.atracao}: ${d.minutosAPe} min`).join('; ') || '—'],
    ['Vantagens', (h) => (vazio(h.vantagens) ? '—' : h.vantagens.join('; '))],
    ['Desvantagens', (h) => (vazio(h.desvantagens) ? '—' : h.desvantagens.join('; '))],
  ]
  return (
    <Section title={`Comparar hotéis (${hoteis.length})`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead><tr><th className="w-36" />{hoteis.map((h) => (
            <th key={h.nome} className="p-2 align-top font-semibold">{h.nome}
              <button type="button" aria-label={`Tirar ${h.nome} da comparação`} className="ml-1 align-middle text-slate-500" onClick={() => onTirar(h.nome)}><X size={14} /></button></th>
          ))}</tr></thead>
          <tbody>{linhas.map(([rot, f]) => (
            <tr key={rot} className="border-t border-slate-200 dark:border-slate-700"><th scope="row" className="p-2 align-top text-xs font-medium text-slate-500 dark:text-slate-400">{rot}</th>
              {hoteis.map((h) => <td key={h.nome} className="p-2 align-top">{f(h)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <button type="button" className="text-sm underline" onClick={onFechar}>Fechar comparação</button>
    </Section>
  )
}

interface Pesquisa { sort: HotelSort; min: string; max: string; estrelas: number; notaMin: number; bairro: string; tipo: string; pa: boolean; canc: boolean; soGuardados: boolean; perto: string[] }
const PESQUISA_VAZIA: Pesquisa = { sort: 'qualidadePreco', min: '', max: '', estrelas: 0, notaMin: 0, bairro: '', tipo: '', pa: false, canc: false, soGuardados: false, perto: [] }

/** Preferências de localização já guardadas (as que a IA usou na geração), para começarem marcadas. */
const pertoGuardado = (trip: Trip) => preferenciasDe(trip, 'hoteis').escolhas.filter((e) => (PERTO_OPCOES as readonly string[]).includes(e))

const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? undefined : Number(s))

function Content({ d, trip }: { d: HotelsData; trip: Trip }) {
  // Os filtros editam um rascunho; só «Aplicar pesquisa» atualiza o mapa e a lista (juntos).
  const [rascunho, setRascunho] = useState<Pesquisa>(() => ({ ...PESQUISA_VAZIA, perto: pertoGuardado(trip) }))
  const [aplicada, setAplicada] = useState<Pesquisa>(() => ({ ...PESQUISA_VAZIA, perto: pertoGuardado(trip) }))
  const set = <K extends keyof Pesquisa>(k: K, v: Pesquisa[K]) => setRascunho((r) => ({ ...r, [k]: v }))
  const { sort, min, max, estrelas, notaMin, bairro, tipo, pa, canc, soGuardados, perto } = rascunho
  const porAplicar = JSON.stringify(rascunho) !== JSON.stringify(aplicada)
  const [rank, setRank] = useState<(typeof RANKINGS)[number][0]>('avaliacoes')
  const [realce, setRealce] = useState<string>()
  const [comparar, setComparar] = useState<string[]>([])
  const [verComparacao, setVerComparacao] = useState(false)
  const comparacaoRef = useRef<HTMLDivElement>(null)
  // Ao abrir a comparação, leva o utilizador diretamente à tabela (e não ao topo da página).
  const [pedidoComparar, setPedidoComparar] = useState(0)
  useEffect(() => {
    if (pedidoComparar) comparacaoRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [pedidoComparar])

  const generatedAt = trip.modules.hotels?.generatedAt
  useEffect(() => {
    if (!generatedAt || d.hoteis.every((h) => trip.historicoPrecos?.[h.nome]?.some((x) => x.em === generatedAt) || !midMoney(h.precoMedioNoite))) return
    // Melhor esforço: o histórico não é crítico (e a viagem pode já não existir).
    patchTrip(trip.id, (t) => ({ historicoPrecos: juntarHistorico(t.historicoPrecos, d.hoteis, generatedAt) })).catch(() => undefined)
  }, [generatedAt, d.hoteis, trip.id, trip.historicoPrecos])

  const precoDe = useMemo(() => precoDeTrip(trip), [trip])
  const lista = useMemo(() => {
    const a = aplicada
    const filtros: HotelFiltros = { min: num(a.min), max: num(a.max), estrelas: a.estrelas, notaMin: a.notaMin, bairro: a.bairro || undefined, tipo: a.tipo || undefined, pequenoAlmoco: a.pa, cancelamentoGratis: a.canc, perto: a.perto }
    const base = a.soGuardados ? d.hoteis.filter((h) => estaGuardado(trip, h.nome)) : d.hoteis
    return sortHotels(filtrarHoteis(base, filtros, precoDe), a.sort, precoDe)
  }, [d.hoteis, precoDe, trip, aplicada])
  const resultadosRef = useRef<HTMLParagraphElement>(null)
  const aplicar = (e?: FormEvent) => {
    e?.preventDefault()
    setAplicada(rascunho)
    setRealce(undefined)
    resultadosRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const bairros = [...new Set(d.hoteis.map(bairroDe).filter((b): b is string => !!b))].sort()
  const tipos = [...new Set(d.hoteis.map(tipoDe).filter((t): t is string => !!t))].sort()
  const temPA = d.hoteis.some((h) => h.pequenoAlmoco != null)
  const temCanc = d.hoteis.some((h) => h.cancelamentoGratis != null)
  const nGuardados = d.hoteis.filter((h) => estaGuardado(trip, h.nome)).length
  const limpar = () => { setRascunho(PESQUISA_VAZIA); setAplicada(PESQUISA_VAZIA) }
  const guardadas = pertoGuardado(trip)
  const mesmasPrefs = guardadas.length === aplicada.perto.length && aplicada.perto.every((x) => guardadas.includes(x))
  /** Guarda a localização como preferência de pesquisa (a IA passa a procurar só hotéis que a cumprem ao regenerar). */
  const guardarPrefs = () => void patchTrip(trip.id, (t) => {
    const atual = preferenciasDe(t, 'hoteis')
    const outras = atual.escolhas.filter((e) => !(PERTO_OPCOES as readonly string[]).includes(e))
    return { preferenciasBusca: { ...t.preferenciasBusca, hoteis: { ...atual, escolhas: [...outras, ...aplicada.perto] } } }
  })

  const ov = trip.modules.overview?.data as OverviewData | undefined
  const visiveis = new Set(lista.map((h) => h.nome))
  const markers: MapMarker[] = [
    ...d.hoteis.filter((h) => visiveis.has(h.nome) && h.localizacao.lat != null && h.localizacao.lon != null)
      .map((h) => { const p = precoDe(h); return { id: idHotel(h.nome), lat: h.localizacao.lat!, lon: h.localizacao.lon!, label: h.nome, kind: 'hotel' as const, tag: p ? formatMoney(Math.round(p), h.precoMedioNoite.moeda) : '?', detail: `${h.precoMedioNoite.min}–${h.precoMedioNoite.max} ${h.precoMedioNoite.moeda}/noite` } }),
    ...(ov?.extras?.atracoes ?? []).map((a) => ({ id: `a-${a.nome}`, lat: a.lat, lon: a.lon, label: a.nome, kind: 'atracao' as const })),
  ]
  const semMapa = d.hoteis.filter((h) => h.localizacao.lat == null).length
  const noMapa = lista.filter((h) => h.localizacao.lat != null && h.localizacao.lon != null).length
  const irPara = (id: string) => {
    if (!id.startsWith('hotel-')) return
    setRealce(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const alternarComparar = (nome: string) => setComparar((c) => (c.includes(nome) ? c.filter((n) => n !== nome) : c.length < MAX_COMPARAR ? [...c, nome] : c))
  const aComparar = comparar.map((n) => d.hoteis.find((h) => h.nome === n)).filter((h): h is Hotel => !!h)

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-1.5 text-sm"><CalendarSearch size={16} className="text-sky-700 dark:text-sky-400" />
        Os preços mudam muito com as datas. <Link className="font-medium text-sky-700 underline dark:text-sky-400" to={`/melhor-semana?destino=${encodeURIComponent(trip.destino)}`}>Ver se noutras datas é mais barato</Link></p>

      {d.bairros.length > 0 && (
        <Section title="Melhores bairros">
          <div className="grid gap-3 sm:grid-cols-2">
            {d.bairros.map((b) => (
              <div key={b.nome} className="text-sm"><p className="font-medium">{b.nome}</p><p className="text-slate-500 dark:text-slate-400">{b.perfil}</p>
                {b.pros.length > 0 && <p><span className="text-green-700">+</span> {b.pros.join('; ')}</p>}{b.contras.length > 0 && <p><span className="text-red-700">−</span> {b.contras.join('; ')}</p>}</div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Rankings">
        <div role="tablist" aria-label="Rankings" className="flex flex-wrap gap-2">
          {RANKINGS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={rank === k} onClick={() => setRank(k)}
              className={cn('rounded-full px-3 py-1 text-sm', rank === k ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700')}>{l}</button>
          ))}
        </div>
        <ol role="tabpanel" className="list-decimal space-y-1 pl-5 text-sm">
          {d.rankings[rank].map((r) => {
            const h = findHotel(d.hoteis, r.nome)
            return <li key={r.nome}><strong><a href={hotelPaginaUrl(r.nome, tripLinkParams(trip))} target="_blank" rel="noopener noreferrer" title="Abrir a ficha deste hotel no Google Hotéis, com as datas da viagem" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{r.nome}</a></strong>{h && <> — <PriceTag money={h.precoMedioNoite} /> <button type="button" className="text-xs text-sky-700 underline dark:text-sky-400" onClick={() => irPara(idHotel(h.nome))}>ver detalhes</button></>}<br /><span className="text-slate-500 dark:text-slate-400">{r.motivo}</span></li>
          })}
          {!d.rankings[rank].length && <p className="text-slate-500">Sem ranking disponível.</p>}
        </ol>
      </Section>

      {verComparacao && aComparar.length > 0 && <div ref={comparacaoRef} className="scroll-mt-48"><Comparacao hoteis={aComparar} trip={trip} onFechar={() => setVerComparacao(false)} onTirar={alternarComparar} /></div>}

      <div className="grid gap-4 lg:grid-cols-[15rem_1fr]">
        <form aria-label="Filtros" onSubmit={aplicar} className="vidro h-fit space-y-3 rounded-2xl p-4 text-sm lg:sticky lg:top-56">
          <div className="flex items-center justify-between"><h3 className="font-semibold">Filtrar</h3><button type="button" className="text-xs underline" onClick={limpar}>Limpar</button></div>
          <label className="block">Ordenar por
            <select value={sort} onChange={(e) => set('sort', e.target.value as HotelSort)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <fieldset><legend className="mb-1">Preço por noite ({trip.moeda})</legend>
            <div className="flex gap-2">
              <input type="number" min={0} value={min} onChange={(e) => set('min', e.target.value)} placeholder="mín." aria-label="Preço mínimo por noite" />
              <input type="number" min={0} value={max} onChange={(e) => set('max', e.target.value)} placeholder="máx." aria-label="Preço máximo/noite" />
            </div>
          </fieldset>
          <label className="block">Estrelas
            <select value={estrelas} onChange={(e) => set('estrelas', Number(e.target.value))}>
              <option value={0}>Qualquer</option>{[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+ estrelas</option>)}
            </select>
          </label>
          <label className="block">Nota mínima
            <select value={notaMin} onChange={(e) => set('notaMin', Number(e.target.value))}>
              <option value={0}>Qualquer</option><option value={7}>Bom: 7+</option><option value={8}>Muito bom: 8+</option><option value={9}>Excelente: 9+</option>
            </select>
          </label>
          <fieldset><legend className="mb-1">Localização</legend>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Localização">
              {PERTO_OPCOES.map((o) => {
                const on = perto.includes(o)
                return <button key={o} type="button" aria-pressed={on} onClick={() => set('perto', on ? perto.filter((x) => x !== o) : [...perto, o])}
                  className={cn('rounded-full border px-2.5 py-1 text-xs', on ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 dark:border-slate-600')}>{o.replace(/^Perto d[oa] /, '').replace(/^\w/, (c) => c.toUpperCase())}</button>
              })}
            </div>
            {bairros.length > 1 && <select className="mt-2" aria-label="Bairro" value={bairro} onChange={(e) => set('bairro', e.target.value)}><option value="">Todos os bairros</option>{bairros.map((b) => <option key={b}>{b}</option>)}</select>}
            {aplicada.perto.length > 0 && !mesmasPrefs && (
              <button type="button" className="mt-2 text-left text-xs text-sky-700 underline dark:text-sky-400" onClick={guardarPrefs}>Pedir à IA hotéis assim na próxima geração</button>
            )}
          </fieldset>
          {tipos.length > 1 && <label className="block">Tipo
            <select value={tipo} onChange={(e) => set('tipo', e.target.value)}><option value="">Todos</option>{tipos.map((t) => <option key={t} value={t}>{t}</option>)}</select>
          </label>}
          {temPA && <label className="flex items-center gap-2"><input type="checkbox" checked={pa} onChange={(e) => set('pa', e.target.checked)} />Pequeno-almoço incluído</label>}
          {temCanc && <label className="flex items-center gap-2"><input type="checkbox" checked={canc} onChange={(e) => set('canc', e.target.checked)} />Cancelamento gratuito</label>}
          <label className="flex items-center gap-2"><input type="checkbox" checked={soGuardados} onChange={(e) => set('soGuardados', e.target.checked)} />Só guardados ♡ ({nGuardados})</label>
          <Button type="submit" className="w-full" disabled={!porAplicar}><Search size={15} />Aplicar pesquisa</Button>
          {porAplicar && <p className="text-xs text-gold-deep dark:text-gold-soft" role="status">Há alterações por aplicar.</p>}
        </form>

        <div className="min-w-0 space-y-4">
          <Section title="Mapa: hotéis e atrações">
            <Map markers={markers} onSelect={irPara} realce={realce} />
            <p className="text-xs text-slate-500 dark:text-slate-400">Toca num preço para ver o hotel na lista.{semMapa > 0 ? ` ${semMapa} hotel(éis) não foram localizados no mapa.` : ''}</p>
          </Section>
          <ProcurarHotel trip={trip} hoteis={d.hoteis} onVer={(n) => irPara(idHotel(n))} />
          <p ref={resultadosRef} className="scroll-mt-56 text-sm text-slate-500 dark:text-slate-400" role="status">{lista.length} de {d.hoteis.length} hotéis{noMapa < lista.length ? ` (${noMapa} no mapa)` : ''} · total para {noitesDa(trip)} noite(s) e {quartosDa(trip)} quarto(s)</p>
          <ul className="space-y-3">{lista.map((h) => (
            <HotelCard key={h.nome} h={h} trip={trip} ativo={realce === idHotel(h.nome)} onHover={setRealce}
              comparar={comparar.includes(h.nome)} onComparar={() => alternarComparar(h.nome)} podeComparar={comparar.length < MAX_COMPARAR} />
          ))}</ul>
          {!lista.length && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-600">Nenhum hotel cumpre estes filtros. <button type="button" className="underline" onClick={limpar}>Limpar filtros</button></p>}
        </div>
      </div>

      {comparar.length > 0 && (
        <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-300 bg-white/95 p-3 text-sm shadow-xl backdrop-blur md:bottom-4 dark:border-sky-800 dark:bg-slate-900/95">
          <span>{comparar.length} hotel(éis) para comparar{comparar.length >= MAX_COMPARAR ? ` (máximo ${MAX_COMPARAR})` : ''}</span>
          <span className="flex gap-2">
            <button type="button" className="underline" onClick={() => { setComparar([]); setVerComparacao(false) }}>Limpar</button>
            <button type="button" disabled={comparar.length < 2} className="rounded-full bg-sky-700 px-3 py-1 font-semibold text-white disabled:opacity-50"
              onClick={() => { setVerComparacao(true); setPedidoComparar((n) => n + 1) }}>Comparar lado a lado</button>
          </span>
        </div>
      )}
      <Disclaimer>Preços e avaliações são estimativas de fontes públicas e variam com as datas e a disponibilidade. O total assume 1 quarto por cada 2 adultos. Confirma no site de reservas antes de decidir.</Disclaimer>
    </div>
  )
}

export default function Hotels({ trip }: { trip: Trip }) {
  return (
    <div className="space-y-4">
      {/* Antes da primeira geração as preferências ficam aqui; depois passam para o painel «Filtrar». */}
      {!trip.modules.hotels && <PreferenciasBusca trip={trip} pagina="hoteis" />}
      <ModuleRunner trip={trip} def={hotelsDef} title="Melhores hotéis">
        {(d) => <Content d={d} trip={trip} />}
      </ModuleRunner>
      {!trip.modules.hotels && <ProcurarHotel trip={trip} />}
      {trip.modules.hotels && <PreferenciasBusca trip={trip} pagina="hoteis" />}
    </div>
  )
}
