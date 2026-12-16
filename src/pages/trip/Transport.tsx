import { useState } from 'react'
import ModuleRunner from '@/components/ModuleRunner'
import PriceTag from '@/components/PriceTag'
import ChooseBox from '@/components/ChooseBox'
import AdicionarEscolha from '@/components/AdicionarEscolha'
import DeepLinkButtons from '@/components/DeepLinkButtons'
import Disclaimer from '@/components/Disclaimer'
import { Section } from '@/components/Section'
import { flightLinks, groundTransportLinks, modeLinks, ticketLinks, tripLinkParams } from '@/lib/deeplinks'
import { transportDef } from '@/lib/modules/transport'
import type { TransportData } from '@/lib/schemas/transport'
import { MODO_LABEL, filterOpcoes, scoreGlobal } from '@/lib/transportView'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

export function Rating({ value, label }: { value: number; label: string }) {
  return (
    <span aria-label={`${label}: ${value} de 5`} className="whitespace-nowrap text-amber-500" title={`${value}/5`}>
      {'★'.repeat(Math.round(value))}<span className="text-slate-300">{'★'.repeat(5 - Math.round(value))}</span>
    </span>
  )
}

function Content({ d, trip }: { d: TransportData; trip: Trip }) {
  const [ambito, setAmbito] = useState<'chegada' | 'local'>('chegada')
  const opcoes = filterOpcoes(d.opcoes, ambito)
  const indisponiveis = d.opcoes.filter((o) => o.ambito === ambito && !o.disponivel)
  const lp = tripLinkParams(trip, { iataOrigem: d.iataOrigem, iataDestino: d.iataDestino })
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Âmbito" className="flex gap-2">
        {([['chegada', `Chegada (${trip.origem} → ${trip.destino})`], ['local', 'No destino']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={ambito === k} onClick={() => setAmbito(k)}
            className={cn('rounded-full px-3 py-1 text-sm', ambito === k ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700')}>{l}</button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-100 dark:bg-slate-800">
            <tr><th className="p-2">Modo</th><th>Preço médio</th><th>Tempo</th><th>Conforto</th><th>Segurança</th><th>Sustentab.</th><th>Global</th><th>Escolher</th></tr>
          </thead>
          <tbody>
            {opcoes.map((o) => (
              <tr key={o.modo + o.ambito} className="border-t border-slate-200 align-top dark:border-slate-700">
                <td className="p-2 font-medium">{MODO_LABEL[o.modo]}{o.operadores.length > 0 && <span className="block text-xs font-normal text-slate-500">{o.operadores.join(', ')}</span>}</td>
                <td>{o.precoMedio ? <PriceTag money={o.precoMedio} /> : '—'}</td>
                <td>{o.tempo}</td>
                <td><Rating value={o.conforto} label="Conforto" /></td>
                <td><Rating value={o.seguranca} label="Segurança" /></td>
                <td><Rating value={o.sustentabilidade} label="Sustentabilidade" />{o.co2Kg != null && <span className="block text-xs text-slate-500">{o.co2Kg} kg CO₂</span>}</td>
                <td className="font-semibold">{scoreGlobal(o)}</td>
                <td className="p-2"><ChooseBox trip={trip} c={{ categoria: 'transporte', nome: o.ambito === 'chegada' ? `${MODO_LABEL[o.modo]} (${trip.origem} → ${trip.destino})` : `${MODO_LABEL[o.modo]} (no destino)`, money: o.precoMedio, unidade: 'pessoa' }} /></td>
              </tr>
            ))}
            {!opcoes.length && <tr><td colSpan={8} className="p-3 text-slate-500">Sem opções disponíveis neste âmbito.</td></tr>}
          </tbody>
        </table>
      </div>
      {indisponiveis.length > 0 && <p className="text-xs text-slate-500">Não disponível: {indisponiveis.map((o) => MODO_LABEL[o.modo]).join(', ')}.</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        {opcoes.map((o) => (
          <Section key={o.modo} title={MODO_LABEL[o.modo]}>
            <p className="text-sm text-green-700">+ {o.vantagens.join('; ') || '—'}</p>
            <p className="text-sm text-red-700">− {o.desvantagens.join('; ') || '—'}</p>
            {o.dicas && <p className="text-sm text-slate-500">{o.dicas}</p>}
            <div className="mt-2"><DeepLinkButtons links={modeLinks(o.modo, o.ambito, lp)} /></div>
          </Section>
        ))}
      </div>

      <Section title="Melhor opção para cada situação">
        <ul className="space-y-2 text-sm">
          {d.recomendacoes.map((r) => <li key={r.situacao}><strong>{r.situacao}:</strong> {r.melhorOpcao}<br /><span className="text-slate-500">{r.porque}</span></li>)}
        </ul>
      </Section>

      {d.aeroportoCentro.length > 0 && (
        <Section title="Do aeroporto ao centro">
          <ul className="space-y-3 text-sm">{d.aeroportoCentro.map((a) => <li key={a.modo}>{a.modo} · {a.tempo}{a.preco && <> · <PriceTag money={a.preco} /></>} <ChooseBox trip={trip} c={{ categoria: 'transporte', nome: `${a.modo} (aeroporto → centro)`, money: a.preco, unidade: 'pessoa' }} /><div className="mt-1"><DeepLinkButtons links={ticketLinks(a.modo, trip.destino, a.siteOficial)} /></div></li>)}</ul>
        </Section>
      )}
      {d.passesTuristicos.length > 0 && (
        <Section title="Passes e bilhetes combinados">
          <ul className="space-y-2 text-sm">{d.passesTuristicos.map((p) => <li key={p.nome}><strong>{p.nome}</strong> · <PriceTag money={p.preco} /> <ChooseBox trip={trip} c={{ categoria: 'transporte', nome: p.nome, money: p.preco, unidade: 'pessoa' }} /><br />{p.inclui}<br /><span className="text-slate-500">Compensa se: {p.compensaSe}</span><div className="mt-1"><DeepLinkButtons links={ticketLinks(p.nome, trip.destino, p.siteOficial)} /></div></li>)}</ul>
        </Section>
      )}

      <AdicionarEscolha trip={trip} categoria="transporte" rotulo="Adicionar um transporte meu" />
      <Section title="Reservar e comparar">
        <h4 className="text-sm font-medium">Voos</h4><DeepLinkButtons links={flightLinks(lp)} />
        <h4 className="text-sm font-medium">Comboio, autocarro e carro</h4><DeepLinkButtons links={groundTransportLinks(lp)} />
      </Section>
      <Disclaimer />
    </div>
  )
}

export default function Transport({ trip }: { trip: Trip }) {
  return (
    <ModuleRunner trip={trip} def={transportDef} title="Transportes inteligentes">
      {(d) => <Content d={d} trip={trip} />}
    </ModuleRunner>
  )
}
