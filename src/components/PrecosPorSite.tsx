import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { create } from 'zustand'
import { BuscarPrecos } from './BuscarPrecos'
import { patchTrip } from '@/lib/db'
import { noitesDa, quartosDa } from '@/lib/escolhas'
import { formatMoney } from '@/lib/format'
import { SITES, eSiteFixo, lerPreco, melhorPreco, ordenarSites, precosDoHotel, registarPreco, rotuloSite, urlsDoHotel, type PrecoNoSite } from '@/lib/precos'
import type { SitePreco, Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

/** O Booking mostra o total da estadia e o Trivago o preço por noite: a pessoa diz o que está a copiar. */
const useModo = create<{ total: boolean; definir: (total: boolean) => void }>((set) => ({ total: false, definir: (total) => set({ total }) }))

const euros = (v: number, moeda: string) => formatMoney(Math.round(v), moeda)
const diasDesde = (em: string) => Math.floor((Date.now() - new Date(em).getTime()) / 86_400_000)

/** Os links de cada site, com um campo para o preço que lá se vê, e o mais barato assinalado. */
export default function PrecosPorSite({ trip, nome, moeda }: { trip: Trip; nome: string; moeda: string }) {
  const { total, definir } = useModo()
  const [invalido, setInvalido] = useState<string>()
  const urls = urlsDoHotel(trip, nome)
  const precos = precosDoHotel(trip, nome)
  const melhor = melhorPreco(precos)
  const atuais = precos.filter((p) => p.atual)
  const mult = noitesDa(trip) * quartosDa(trip)

  const guardar = (site: string, txt: string, antes: string) => {
    if (txt === antes) return setInvalido((i) => (i === site ? undefined : i))
    const n = lerPreco(txt)
    if (n === undefined) return setInvalido(site)
    setInvalido(undefined)
    void patchTrip(trip.id, (t) => registarPreco(t, nome, site, n === null ? undefined : total ? n / mult : n))
  }

  const nota = (site: string, p?: PrecoNoSite) => {
    if (invalido === site) return <span role="alert" className="text-red-600">Não é um preço</span>
    if (!p) return site === 'trivago' ? 'Escolhe lá as datas' : null
    if (!p.atual) return <span className="text-amber-700 dark:text-amber-400">Era para outras datas</span>
    const velho = diasDesde(p.em) > 7 ? ` · há ${diasDesde(p.em)} dias` : ''
    if (p.site === melhor?.site && atuais.length > 1) return <span className="font-semibold text-green-700 dark:text-green-400">Mais barato{velho}</span>
    const dif = melhor ? p.valor - melhor.valor : 0
    return `${dif >= 1 ? `+${euros(dif, moeda)}/noite` : total ? `${euros(p.valor, moeda)}/noite` : `${euros(p.valor * mult, moeda)} no total`}${velho}`
  }

  const maisCaro = atuais.length > 1 ? atuais.reduce((a, b) => (b.valor > a.valor ? b : a)) : undefined

  // Os seis sites de sempre, mais os que a trivago tiver devolvido.
  const quadro = [...SITES.map((s) => s.id as string), ...ordenarSites(precos.map((p) => p.site)).filter((id) => !eSiteFixo(id))]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold">Comparar preços entre sites</p>
        <div role="group" aria-label="Que preço vais escrever" className="inline-flex rounded-full border border-slate-300 p-0.5 text-xs dark:border-slate-600">
          {([[false, 'Por noite'], [true, `Total (${noitesDa(trip)} noite(s))`]] as const).map(([v, rotulo]) => (
            <button key={rotulo} type="button" aria-pressed={total === v} onClick={() => definir(v)}
              className={cn('rounded-full px-2.5 py-0.5', total === v ? 'bg-sky-600 text-white' : 'text-slate-600 dark:text-slate-300')}>{rotulo}</button>
          ))}
        </div>
      </div>
      <BuscarPrecos trip={trip} nome={nome} moeda={moeda} />
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {quadro.map((id) => {
          const label = rotuloSite(id)
          const p = precos.find((x) => x.site === id)
          const escrito = p ? String(Math.round((total ? p.valor * mult : p.valor) * 100) / 100).replace('.', ',') : ''
          const destaque = !!p && p.atual && p.site === melhor?.site && atuais.length > 1
          return (
            <li key={id} className={cn('space-y-1 rounded-lg border p-2', destaque ? 'border-green-600 bg-green-50 dark:bg-green-950/40' : 'border-slate-300 dark:border-slate-600')}>
              <a href={p?.atual && p.url ? p.url : urls[(eSiteFixo(id) ? id : 'booking') as SitePreco]} title={p?.atual && p.url ? 'Ver esta oferta' : undefined} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-1 text-sm font-medium hover:text-sky-700 dark:hover:text-sky-400">
                <span className="truncate">{label}</span><ExternalLink size={12} className="shrink-0" />
              </a>
              <input key={`${total}-${escrito}`} type="text" inputMode="decimal" defaultValue={escrito}
                aria-label={`Preço de ${nome} em ${label}`} placeholder={total ? `total ${moeda}` : `${moeda}/noite`}
                className="!w-full !px-2 !py-1 !text-xs" onBlur={(e) => guardar(id, e.target.value, escrito)}
                // Enter guarda o preço (e não envia o formulário onde o quadro possa estar).
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
              <p className="min-h-4 text-[11px] leading-4 text-slate-500 dark:text-slate-400">{nota(id, p)}</p>
              {p?.atual && p.condicoes && <p className="text-[11px] leading-4 text-slate-600 dark:text-slate-300">{p.condicoes}</p>}
            </li>
          )
        })}
      </ul>
      {melhor && maisCaro && maisCaro.valor - melhor.valor >= 1 && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          Mais barato: <strong>{rotuloSite(melhor.site)}</strong>. Poupas {euros((maisCaro.valor - melhor.valor) * mult, moeda)} na estadia face a {rotuloSite(maisCaro.site)}.
        </p>
      )}
    </div>
  )
}

/** Todos os hotéis com preços registados: o mais barato de cada um e os sites principais. */
export function TabelaPrecos({ trip, moeda }: { trip: Trip; moeda: string }) {
  const linhas = Object.keys(trip.precosVistos ?? {})
    .map((nome) => ({ nome, precos: precosDoHotel(trip, nome).filter((p) => p.atual) }))
    .filter((l) => l.precos.length)
    .sort((a, b) => melhorPreco(a.precos)!.valor - melhorPreco(b.precos)!.valor)
  if (!linhas.length) return null
  const sites = SITES.filter((s) => linhas.some((l) => l.precos.some((p) => p.site === s.id)))
  const haOutros = linhas.some((l) => l.precos.some((p) => !eSiteFixo(p.site)))
  const th = 'whitespace-nowrap p-2 text-xs font-medium text-slate-500 dark:text-slate-400'
  return (
    <section aria-labelledby="tabela-precos" className="vidro space-y-2 rounded-2xl p-4">
      <h3 id="tabela-precos" className="font-semibold">Preços que já comparaste</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr><th scope="col" className={th}>Hotel (por noite)</th><th scope="col" className={th}>Mais barato</th>
            {sites.map((s) => <th scope="col" key={s.id} className={th}>{s.label}</th>)}
            {haOutros && <th scope="col" className={th}>Outros sites</th>}</tr></thead>
          <tbody>{linhas.map((l) => {
            const melhor = melhorPreco(l.precos)!
            const outro = melhorPreco(l.precos.filter((p) => !eSiteFixo(p.site)))
            return (
              <tr key={l.nome} className="border-t border-slate-200 align-top dark:border-slate-700">
                <th scope="row" className="p-2 font-medium">{l.nome}</th>
                <td className="min-w-36 p-2"><span className="font-semibold text-green-700 dark:text-green-400">{euros(melhor.valor, moeda)}</span> {rotuloSite(melhor.site)}
                  {melhor.condicoes && <span className="block text-[11px] text-slate-500 dark:text-slate-400">{melhor.condicoes}</span>}</td>
                {sites.map((s) => {
                  const p = l.precos.find((x) => x.site === s.id)
                  return <td key={s.id} className="whitespace-nowrap p-2">{p ? euros(p.valor, moeda) : '—'}</td>
                })}
                {haOutros && <td className="whitespace-nowrap p-2">{outro ? `${euros(outro.valor, moeda)} ${rotuloSite(outro.site)}` : '—'}</td>}
              </tr>
            )
          })}</tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">Antes de decidir, compara as condições (pequeno-almoço, cancelamento) e o tipo de quarto.</p>
    </section>
  )
}
