import { useMemo, useState } from 'react'
import PreferenciasBusca from '@/components/PreferenciasBusca'
import ModuleRunner from '@/components/ModuleRunner'
import PriceTag from '@/components/PriceTag'
import ChooseBox from '@/components/ChooseBox'
import AdicionarEscolha from '@/components/AdicionarEscolha'
import DeepLinkButtons from '@/components/DeepLinkButtons'
import Disclaimer from '@/components/Disclaimer'
import { Bullets, Section } from '@/components/Section'
import { Map } from '@/components/Lazy'
import type { MapMarker } from '@/components/MapView'
import { bookingUrl, googleHotelsUrl, hotelUrl, mapsSearchUrl, tripAdvisorUrl, tripLinkParams } from '@/lib/deeplinks'
import { filterByMaxPrice, findHotel, sortHotels, type HotelSort } from '@/lib/hotelsView'
import { hotelsDef } from '@/lib/modules/hotels'
import type { Hotel, HotelsData } from '@/lib/schemas/hotels'
import type { OverviewData } from '@/lib/schemas/overview'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const SORTS: [HotelSort, string][] = [['preco', 'Preço'], ['avaliacao', 'Avaliação'], ['qualidadePreco', 'Qualidade/preço'], ['categoria', 'Categoria']]
const RANKINGS = [['avaliacoes', 'Avaliações'], ['melhorPreco', 'Melhor preço'], ['familias', 'Famílias'], ['casais', 'Casais']] as const

function HotelCard({ h, trip }: { h: Hotel; trip: Trip }) {
  const lp = { ...tripLinkParams(trip), destino: `${h.nome}, ${trip.destino}` }
  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold"><a href={bookingUrl(lp)} target="_blank" rel="noopener noreferrer" title="Abrir no Booking.com com as datas da viagem" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{h.nome}</a> <span className="text-sm font-normal" aria-label={`${h.categoria} estrelas`}>{h.categoria > 0 ? '★'.repeat(h.categoria) : ''}</span></h4>
          <p className="text-sm text-slate-500">{h.localizacao.bairro ?? h.localizacao.morada ?? '—'}</p>
        </div>
        <div className="text-right text-sm">
          <PriceTag money={h.precoMedioNoite} /><span className="text-xs text-slate-500"> /noite</span>
          <p>{h.avaliacao ? `${h.avaliacao.nota}/${h.avaliacao.escala} (${h.avaliacao.fonte})` : 'Sem avaliação'} · Q/P {h.relacaoQualidadePreco}/10</p>
        </div>
      </div>
      <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
        <div><p className="font-medium text-green-700">Vantagens</p><Bullets items={h.vantagens} /></div>
        <div><p className="font-medium text-red-700">Desvantagens</p><Bullets items={h.desvantagens} /></div>
      </div>
      <p className="mt-2 text-sm"><strong>Transportes:</strong> {h.acessoTransportes}</p>
      {h.distanciaAtracoes.length > 0 && (
        <p className="text-sm"><strong>A pé:</strong> {h.distanciaAtracoes.map((d) => `${d.atracao} (${d.minutosAPe} min, ${d.km} km)`).join(' · ')}</p>
      )}
      <p className="text-sm"><strong>Perfil ideal:</strong> {h.perfilIdeal.join(', ') || '—'}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <ChooseBox trip={trip} c={{ categoria: 'hotel', nome: h.nome, money: h.precoMedioNoite, unidade: 'noite', link: bookingUrl(lp) }} />
        <DeepLinkButtons links={[
          { id: 'b', label: 'Booking.com', url: bookingUrl(lp) },
          { id: 'g', label: 'Google Hotéis', url: googleHotelsUrl(lp) },
          { id: 't', label: 'TripAdvisor', url: tripAdvisorUrl(`${h.nome} ${trip.destino}`) },
          { id: 'm', label: 'Mapa', url: mapsSearchUrl(`${h.nome}, ${trip.destino}`) },
        ]} />
      </div>
    </li>
  )
}

function Content({ d, trip }: { d: HotelsData; trip: Trip }) {
  const [sort, setSort] = useState<HotelSort>('qualidadePreco')
  const [max, setMax] = useState<string>('')
  const [rank, setRank] = useState<(typeof RANKINGS)[number][0]>('avaliacoes')
  const lista = useMemo(() => sortHotels(filterByMaxPrice(d.hoteis, max === '' ? undefined : Number(max)), sort), [d.hoteis, max, sort])

  const ov = trip.modules.overview?.data as OverviewData | undefined
  const markers: MapMarker[] = [
    ...d.hoteis.filter((h) => h.localizacao.lat != null && h.localizacao.lon != null)
      .map((h) => ({ id: `h-${h.nome}`, lat: h.localizacao.lat!, lon: h.localizacao.lon!, label: h.nome, kind: 'hotel' as const, detail: `${h.precoMedioNoite.min}–${h.precoMedioNoite.max} ${h.precoMedioNoite.moeda}/noite` })),
    ...(ov?.extras?.atracoes ?? []).map((a) => ({ id: `a-${a.nome}`, lat: a.lat, lon: a.lon, label: a.nome, kind: 'atracao' as const })),
  ]
  const semMapa = d.hoteis.filter((h) => h.localizacao.lat == null).length

  return (
    <div className="space-y-4">
      {d.bairros.length > 0 && (
        <Section title="Melhores bairros">
          <div className="grid gap-3 sm:grid-cols-2">
            {d.bairros.map((b) => (
              <div key={b.nome} className="text-sm"><p className="font-medium">{b.nome}</p><p className="text-slate-500">{b.perfil}</p>
                <p><span className="text-green-700">+</span> {b.pros.join('; ')}</p><p><span className="text-red-700">−</span> {b.contras.join('; ')}</p></div>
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
            return <li key={r.nome}><strong><a href={hotelUrl(r.nome, tripLinkParams(trip))} target="_blank" rel="noopener noreferrer" title="Abrir no Booking.com com as datas da viagem" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{r.nome}</a></strong>{h && <> — <PriceTag money={h.precoMedioNoite} /> <ChooseBox trip={trip} c={{ categoria: 'hotel', nome: h.nome, money: h.precoMedioNoite, unidade: 'noite' }} /></>}<br /><span className="text-slate-500">{r.motivo}</span></li>
          })}
          {!d.rankings[rank].length && <p className="text-slate-500">Sem ranking disponível.</p>}
        </ol>
      </Section>

      <Section title="Mapa: hotéis e atrações">
        <Map markers={markers} />
        {semMapa > 0 && <p className="text-xs text-slate-500">{semMapa} hotel(éis) não foram localizados no mapa.</p>}
      </Section>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Ordenar por
          <select value={sort} onChange={(e) => setSort(e.target.value as HotelSort)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="text-sm">Preço máximo/noite ({trip.moeda})
          <input type="number" min={0} value={max} onChange={(e) => setMax(e.target.value)} placeholder="sem limite" />
        </label>
        <p className="text-sm text-slate-500" role="status">{lista.length} de {d.hoteis.length} hotéis</p>
      </div>
      <ul className="space-y-3">{lista.map((h) => <HotelCard key={h.nome} h={h} trip={trip} />)}</ul>
      <AdicionarEscolha trip={trip} categoria="hotel" rotulo="Adicionar um hotel meu" />
      <Disclaimer>Preços e avaliações são estimativas de fontes públicas e variam com as datas e a disponibilidade. Confirma no site de reservas antes de decidir.</Disclaimer>
    </div>
  )
}

export default function Hotels({ trip }: { trip: Trip }) {
  return (
    <div className="space-y-4">
      <PreferenciasBusca trip={trip} pagina="hoteis" />
    <ModuleRunner trip={trip} def={hotelsDef} title="Melhores hotéis">
      {(d) => <Content d={d} trip={trip} />}
    </ModuleRunner>
    </div>
  )
}
