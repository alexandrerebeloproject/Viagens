import { Link } from 'react-router-dom'
import PreferenciasBusca from '@/components/PreferenciasBusca'
import ModuleRunner from '@/components/ModuleRunner'
import PriceTag from '@/components/PriceTag'
import ChooseBox from '@/components/ChooseBox'
import DeepLinkButtons from '@/components/DeepLinkButtons'
import Disclaimer from '@/components/Disclaimer'
import { Bullets, Section } from '@/components/Section'
import { ClimateChart, Map } from '@/components/Lazy'
import type { MapMarker } from '@/components/MapView'
import { activityLinks, monumentUrl, civitatisUrl, flightLinks, getYourGuideUrl, groundTransportLinks, hotelLinks, mapsSearchUrl, restaurantLinks, tripAdvisorUrl, tripLinkParams, viatorUrl } from '@/lib/deeplinks'
import { overviewDef } from '@/lib/modules/overview'
import type { OverviewData } from '@/lib/schemas/overview'
import type { Trip } from '@/lib/types'

function markers(d: OverviewData): MapMarker[] {
  return d.extras.atracoes.map((a) => ({ id: a.nome, lat: a.lat, lon: a.lon, label: a.nome, kind: 'atracao' }))
}

export default function Overview({ trip }: { trip: Trip }) {
  return (
    <div className="space-y-4">
      <PreferenciasBusca trip={trip} pagina="planeador" />
    <ModuleRunner trip={trip} def={overviewDef} title="Planeador completo">
      {(d) => {
        const lp = tripLinkParams(trip, { iataOrigem: d.iataOrigem, iataDestino: d.iataDestino })
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Section title="Melhor época">
                <p className="text-sm"><strong>{d.melhorEpoca.meses.join(', ')}</strong> — {d.melhorEpoca.porque}</p>
                {d.melhorEpoca.epocasEvitar && <p className="text-sm text-slate-500">Evitar: {d.melhorEpoca.epocasEvitar}</p>}
              </Section>
              <Section title="Duração recomendada">
                <p className="text-sm"><strong>{d.duracaoRecomendada.dias} dias</strong> — {d.duracaoRecomendada.justificacao}</p>
              </Section>
              <Section title="Orçamento estimado">
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between gap-2"><dt>Económico</dt><dd><PriceTag money={d.orcamentoEstimado.economico} /></dd></div>
                  <div className="flex justify-between gap-2"><dt>Intermédio</dt><dd><PriceTag money={d.orcamentoEstimado.intermedio} /></dd></div>
                  <div className="flex justify-between gap-2"><dt>Por pessoa/dia</dt><dd><PriceTag money={d.orcamentoEstimado.porPessoaPorDia} /></dd></div>
                </dl>
              </Section>
              <Section title="Transporte recomendado">
                <p className="text-sm"><strong>Chegada:</strong> {d.transporteRecomendado.chegada}</p>
                <p className="text-sm"><strong>No destino:</strong> {d.transporteRecomendado.local}</p>
              </Section>
            </div>

            <Section title="Documentação necessária">
              {!d.documentacao.disponivel && <p className="text-sm text-amber-700">Informação não disponível nas fontes. Confirma no MNE / embaixada.</p>}
              <Bullets items={d.documentacao.itens} />
              {d.documentacao.vistos && <p className="text-sm"><strong>Vistos:</strong> {d.documentacao.vistos}</p>}
              {d.documentacao.saude && <p className="text-sm"><strong>Saúde:</strong> {d.documentacao.saude}</p>}
              <Disclaimer>Os requisitos de entrada mudam com frequência. Confirma sempre no Portal das Comunidades (MNE) e na embaixada do país antes de viajar.</Disclaimer>
            </Section>

            {d.extras.pais && (
              <Section title={`Sobre ${d.extras.pais.nome}`}>
                <ul className="space-y-1 text-sm">
                  {d.extras.pais.capital && <li><strong>Capital:</strong> {d.extras.pais.capital}</li>}
                  <li><strong>Moeda:</strong> {d.extras.pais.moedas.map((m) => `${m.nome} (${m.codigo})`).join(', ') || '—'}
                    {d.extras.cambio && <> · 1 {d.extras.cambio.de} ≈ {d.extras.cambio.taxa.toFixed(2)} {d.extras.cambio.para}</>}</li>
                  <li><strong>Línguas:</strong> {d.extras.pais.linguas.join(', ') || '—'}</li>
                  {d.extras.pais.indicativo && <li><strong>Indicativo:</strong> {d.extras.pais.indicativo}</li>}
                  <li><strong>Fuso horário:</strong> {d.extras.pais.fusosHorarios.slice(0, 2).join(', ') || '—'}</li>
                </ul>
              </Section>
            )}

            {d.extras.clima.length > 0 && <Section title="Clima médio por mês"><ClimateChart clima={d.extras.clima} /></Section>}

            <Section title="Atrações imperdíveis">
              <ul className="space-y-3">
                {d.atracoesImperdiveis.map((a) => {
                  const q = `${a.nome} ${trip.destino}`
                  const link = 'text-sky-700 dark:text-sky-400 underline'
                  return (
                    <li key={a.nome} className="text-sm">
                      <p><strong><a href={monumentUrl(a.nome, trip.destino, a.siteOficial)} target="_blank" rel="noopener noreferrer" title="Abrir a página oficial" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{a.nome}</a></strong> · {a.tempoVisita}{a.preco && <> · <PriceTag money={a.preco} /></>}
                        {a.reservarAntecipado && (
                          <a href={getYourGuideUrl(q)} target="_blank" rel="noopener noreferrer"
                            title="Abrir pesquisa de bilhetes no GetYourGuide"
                            className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900 underline hover:bg-amber-200">reservar antes ↗</a>
                        )}</p>
                      <ChooseBox trip={trip} c={{ categoria: 'atividade', nome: a.nome, money: a.preco, unidade: 'pessoa', link: monumentUrl(a.nome, trip.destino, a.siteOficial) }} />
                      {a.dica && <p className="text-slate-500">{a.dica}</p>}
                      <p className="text-xs">
                        {a.reservarAntecipado && <>Bilhetes: <a className={link} target="_blank" rel="noopener noreferrer" href={getYourGuideUrl(q)}>GetYourGuide</a> · <a className={link} target="_blank" rel="noopener noreferrer" href={civitatisUrl(q)}>Civitatis</a> · <a className={link} target="_blank" rel="noopener noreferrer" href={viatorUrl(q)}>Viator</a> · </>}
                        <a className={link} target="_blank" rel="noopener noreferrer" href={tripAdvisorUrl(q)}>TripAdvisor</a> · <a className={link} target="_blank" rel="noopener noreferrer" href={mapsSearchUrl(`${a.nome}, ${trip.destino}`)}>Ver no Google Maps</a>
                      </p>
                    </li>
                  )
                })}
              </ul>
              <Map markers={markers(d)} />
            </Section>

            <Section title="Restaurantes recomendados">
              <ul className="space-y-3">
                {d.restaurantes.map((r) => (
                  <li key={r.nome} className="text-sm">
                    <p><strong>{r.nome}</strong> · {r.tipo}{r.bairro && ` · ${r.bairro}`}{r.precoMedio && <> · <PriceTag money={r.precoMedio} /></>}</p>
                    <p className="text-slate-500">{r.porqueIr}</p>
                    <ChooseBox trip={trip} c={{ categoria: 'restaurante', nome: r.nome, money: r.precoMedio, unidade: 'pessoa' }} />
                    <DeepLinkButtons links={restaurantLinks(`${r.nome} ${trip.destino}`)} />
                  </li>
                ))}
              </ul>
            </Section>

            <div className="grid gap-3 sm:grid-cols-2">
              <Section title="Experiências locais"><Bullets items={d.experienciasLocais} /></Section>
              <Section title="Custos médios">
                <dl className="space-y-1 text-sm">
                  {d.custosMedios.map((c) => <div key={c.item} className="flex justify-between gap-2"><dt>{c.item}</dt><dd><PriceTag money={c.preco} /></dd></div>)}
                </dl>
              </Section>
              <Section title="Dicas de segurança"><Bullets items={d.dicasSeguranca} /></Section>
              <Section title="Dicas culturais"><Bullets items={d.dicasCulturais} /></Section>
            </div>
            <Section title="Erros mais frequentes dos turistas"><Bullets items={d.errosTuristas} /></Section>

            <Section title="Itinerário resumido">
              <ol className="space-y-2 text-sm">
                {d.itinerarioResumo.map((i) => <li key={i.dia}><strong>Dia {i.dia} — {i.titulo}</strong><br /><span className="text-slate-500">{i.destaques.join(' · ')}</span></li>)}
              </ol>
              <Link to={`/viagem/${trip.id}/itinerario`} className="inline-block text-sm text-sky-700 dark:text-sky-400 underline">Gerar itinerário detalhado →</Link>
            </Section>

            <Section title="Reservar e comparar">
              <p className="text-xs text-slate-500">Abrem nos sites oficiais com os teus dados preenchidos, para confirmares preços reais.</p>
              <h4 className="text-sm font-medium">Hotéis</h4><DeepLinkButtons links={hotelLinks(lp)} />
              <h4 className="text-sm font-medium">Voos</h4><DeepLinkButtons links={flightLinks(lp)} />
              <h4 className="text-sm font-medium">Comboio, autocarro e carro</h4><DeepLinkButtons links={groundTransportLinks(lp)} />
              <h4 className="text-sm font-medium">Atividades</h4><DeepLinkButtons links={activityLinks(trip.destino)} />
            </Section>
            <Disclaimer />
          </div>
        )
      }}
    </ModuleRunner>
    </div>
  )
}
