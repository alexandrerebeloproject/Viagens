import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { convertWithRates, getRates, type Rates } from '@/lib/apis/frankfurter'
import { newId, patchTrip } from '@/lib/db'
import { CATEGORIA_ESCOLHA, resumoEscolhas } from '@/lib/escolhas'
import { formatDate, formatMoney } from '@/lib/format'
import type { CategoriaEscolha, Despesa, Trip } from '@/lib/types'
import { Button } from './ui/Button'

const MOEDAS = ['EUR', 'USD', 'GBP', 'CHF', 'BRL', 'JPY', 'CZK', 'PLN', 'HUF', 'DKK', 'SEK', 'NOK', 'TRY', 'MAD']
const hoje = () => new Date().toISOString().slice(0, 10)

/** Soma das despesas na moeda da viagem; as que não dá para converter ficam de fora (e são contadas). */
export function totalDespesas(despesas: Despesa[], moeda: string, rates?: Rates): { total: number; semConversao: number } {
  let total = 0, semConversao = 0
  for (const d of despesas) {
    if (d.moeda === moeda) total += d.valor
    else if (rates) { try { total += convertWithRates(d.valor, d.moeda, moeda, rates, moeda) } catch { semConversao++ } }
    else semConversao++
  }
  return { total: Math.round(total * 100) / 100, semConversao }
}

/** Registo rápido do que gastas durante a viagem, comparado com o orçamento ou com as tuas escolhas. */
export default function Despesas({ trip }: { trip: Trip }) {
  const lista = trip.despesas ?? []
  const [desc, setDesc] = useState('')
  const [valor, setValor] = useState('')
  const [moeda, setMoeda] = useState(trip.moeda)
  const [cat, setCat] = useState<CategoriaEscolha>('restaurante')
  const [rates, setRates] = useState<Rates>()
  const precisaCambio = lista.some((d) => d.moeda !== trip.moeda)
  useEffect(() => { if (precisaCambio) getRates(trip.moeda).then(setRates).catch(() => undefined) }, [precisaCambio, trip.moeda])

  const { total, semConversao } = totalDespesas(lista, trip.moeda, rates)
  const referencia = trip.orcamentoTotal ?? (resumoEscolhas(trip).total || undefined)
  const pct = referencia ? Math.round((total / referencia) * 100) : undefined
  const adicionar = () => {
    const v = Number(valor.replace(',', '.'))
    if (!desc.trim() || !Number.isFinite(v) || v <= 0) return
    void patchTrip(trip.id, (t) => ({ despesas: [{ id: newId(), data: hoje(), descricao: desc.trim(), valor: v, moeda, categoria: cat }, ...(t.despesas ?? [])] }))
    setDesc(''); setValor('')
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-2xl font-semibold">{formatMoney(total, trip.moeda)}</p>
        {referencia ? <p className="text-sm text-slate-600 dark:text-slate-300">{pct}% de {formatMoney(referencia, trip.moeda)} {trip.orcamentoTotal ? '(orçamento)' : '(as tuas escolhas)'}</p> : <p className="text-sm text-slate-500">Define um orçamento para comparar.</p>}
      </div>
      {pct != null && <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Gasto face ao orçamento"><div className={pct > 100 ? 'h-full bg-red-500' : pct > 85 ? 'h-full bg-amber-500' : 'h-full bg-green-600'} style={{ width: `${Math.min(pct, 100)}%` }} /></div>}
      {semConversao > 0 && <p className="text-xs text-amber-700">{semConversao} despesa(s) noutra moeda não entraram no total (sem câmbio disponível).</p>}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); adicionar() }}>
        <input aria-label="Descrição da despesa" className="min-w-40 flex-1" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Jantar, táxi, museu…" />
        <input aria-label="Valor" className="!w-28" type="number" min={0} step="0.01" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Valor" />
        <select aria-label="Moeda da despesa" className="!w-24" value={moeda} onChange={(e) => setMoeda(e.target.value)}>{[...new Set([trip.moeda, ...MOEDAS])].map((m) => <option key={m}>{m}</option>)}</select>
        <select aria-label="Categoria da despesa" className="!w-44" value={cat} onChange={(e) => setCat(e.target.value as CategoriaEscolha)}>{(Object.keys(CATEGORIA_ESCOLHA) as CategoriaEscolha[]).map((c) => <option key={c} value={c}>{CATEGORIA_ESCOLHA[c]}</option>)}</select>
        <Button type="submit"><Plus size={16} />Registar</Button>
      </form>
      {lista.length > 0 && (
        <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-700">
          {lista.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 py-1.5">
              <span><span className="text-xs text-slate-500">{formatDate(d.data)} · {CATEGORIA_ESCOLHA[d.categoria]}</span><br />{d.descricao}</span>
              <span className="flex items-center gap-3"><span className="font-medium tabular-nums">{formatMoney(d.valor, d.moeda)}</span>
                <button type="button" aria-label={`Apagar despesa ${d.descricao}`} onClick={() => void patchTrip(trip.id, (t) => ({ despesas: (t.despesas ?? []).filter((x) => x.id !== d.id) }))}><Trash2 size={14} className="text-red-600" /></button></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
