import ModuleRunner from '@/components/ModuleRunner'
import DeepLinkButtons from '@/components/DeepLinkButtons'
import Disclaimer from '@/components/Disclaimer'
import { flightLinks, groundTransportLinks } from '@/lib/deeplinks'
import { formatDate, formatMoney } from '@/lib/format'
import { connectionsDef } from '@/lib/modules/connections'
import { pernas } from '@/lib/roteiro'
import type { ConnectionsData, ModoLigacao } from '@/lib/schemas/connections'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

export const MODO_LIGACAO: Record<ModoLigacao, string> = { aviao: 'Avião', comboio: 'Comboio', autocarro: 'Autocarro', carro: 'Carro' }

function Content({ d, trip }: { d: ConnectionsData; trip: Trip }) {
  const legs = pernas(trip)
  return (
    <div className="space-y-4">
      {d.conselhoGeral && <p className="rounded-lg bg-sky-50 p-3 text-sm dark:bg-sky-950">{d.conselhoGeral}</p>}
      {d.pernas.map((p, i) => {
        const leg = legs.find((l) => l.de === p.de && l.para === p.para) ?? legs[i]
        const lp = { origem: p.de, destino: p.para, checkin: leg?.data, adultos: trip.perfil.adultos, criancas: trip.perfil.criancas, iataOrigem: p.iataDe, iataDestino: p.iataPara }
        return (
          <section key={`${p.de}-${p.para}-${i}`} className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <h3 className="font-semibold">{p.de} → {p.para}{leg?.data ? <span className="font-normal text-slate-500"> · dia {leg.dia} ({formatDate(leg.data)})</span> : null}</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-100 dark:bg-slate-800"><tr><th className="p-2">Modo</th><th>Porta a porta</th><th>Preço/pessoa</th><th>Prós e contras</th></tr></thead>
                <tbody>
                  {p.opcoes.map((o) => (
                    <tr key={o.modo} className={cn('border-t border-slate-200 align-top dark:border-slate-700', o.modo === p.recomendada && 'bg-green-50/60 dark:bg-green-950/30', !o.disponivel && 'opacity-60')}>
                      <td className="p-2 font-medium">{MODO_LIGACAO[o.modo]}
                        <span className="block text-xs font-normal">{o.modo === p.recomendada && <b className="text-green-700">★ Recomendado </b>}{o.modo === p.maisBarata && <b className="text-sky-700">Mais barato </b>}{o.modo === p.maisRapida && <b className="text-violet-700">Mais rápido</b>}</span>
                        {o.operadores.length > 0 && <span className="block text-xs font-normal text-slate-500">{o.operadores.join(', ')}</span>}</td>
                      <td>{o.disponivel ? `${o.duracaoHoras.toFixed(1)} h` : 'Indisponível'}</td>
                      <td>{o.disponivel ? `${formatMoney(o.precoPorPessoa.min, o.precoPorPessoa.moeda)}–${formatMoney(o.precoPorPessoa.max, o.precoPorPessoa.moeda)}` : '—'}</td>
                      <td className="py-2 text-xs">{o.vantagens.length > 0 && <span className="block text-green-700">+ {o.vantagens.join('; ')}</span>}{o.desvantagens.length > 0 && <span className="block text-red-700">− {o.desvantagens.join('; ')}</span>}{o.dica && <span className="block text-slate-500">{o.dica}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm"><strong>Conclusão:</strong> {p.porque}{p.poupancaPorPessoa ? ` Poupança até ${formatMoney(p.poupancaPorPessoa, trip.moeda)} por pessoa.` : ''}</p>
            <DeepLinkButtons links={[...flightLinks(lp), ...groundTransportLinks(lp).filter((l) => ['trainline', 'omio', 'rome2rio', 'flixbus'].includes(l.id))]} />
          </section>
        )
      })}
      <Disclaimer />
    </div>
  )
}

export default function Ligacoes({ trip }: { trip: Trip }) {
  return (
    <ModuleRunner trip={trip} def={connectionsDef} title="Avião ou comboio entre cidades">
      {(d) => <Content d={d} trip={trip} />}
    </ModuleRunner>
  )
}
