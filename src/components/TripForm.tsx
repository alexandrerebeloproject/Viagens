import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from './ui/Button'
import { Field } from './ui/Field'
import type { TravelerProfile, Trip } from '@/lib/types'
import { daysBetween } from '@/lib/format'
import { Link } from 'react-router-dom'
import CidadeInput from './CidadeInput'

export type TripFormValues = Pick<
  Trip,
  'titulo' | 'origem' | 'destino' | 'dataInicio' | 'dataFim' | 'flexivel' | 'orcamentoTotal' | 'moeda' | 'perfil'
>

const NACIONALIDADES: [string, string][] = [
  ['PT', 'Portugal'], ['BR', 'Brasil'], ['AO', 'Angola'], ['MZ', 'Moçambique'], ['CV', 'Cabo Verde'], ['ES', 'Espanha'], ['FR', 'França'],
  ['DE', 'Alemanha'], ['IT', 'Itália'], ['GB', 'Reino Unido'], ['IE', 'Irlanda'], ['NL', 'Países Baixos'], ['BE', 'Bélgica'], ['LU', 'Luxemburgo'],
  ['CH', 'Suíça'], ['AT', 'Áustria'], ['PL', 'Polónia'], ['RO', 'Roménia'], ['UA', 'Ucrânia'], ['US', 'Estados Unidos'], ['CA', 'Canadá'],
  ['MX', 'México'], ['AR', 'Argentina'], ['CN', 'China'], ['IN', 'Índia'], ['JP', 'Japão'], ['AU', 'Austrália'], ['ZA', 'África do Sul'],
]

const INTERESSES = ['Cultura', 'Gastronomia', 'Natureza', 'Aventura', 'História', 'Vida noturna', 'Compras', 'Bem-estar', 'Praia']

export default function TripForm({
  initial, submitLabel, onSubmit, multi,
}: {
  initial: TripFormValues; submitLabel: string; onSubmit: (v: TripFormValues) => void | Promise<void>
  /** Roteiro com várias cidades: troca o campo «Destino» por `node` e valida com `validar`. */
  multi?: { node: ReactNode; validar: (v: TripFormValues) => string }
}) {
  const [v, setV] = useState<TripFormValues>(initial)
  const [error, setError] = useState('')
  const set = <K extends keyof TripFormValues>(k: K, val: TripFormValues[K]) => setV((s) => ({ ...s, [k]: val }))
  const setPerfil = (p: Partial<TravelerProfile>) => set('perfil', { ...v.perfil, ...p })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!multi && !v.destino.trim()) return setError('Indica o destino.')
    if (!v.origem.trim()) return setError('Indica a origem.')
    if (multi) {
      if (!v.dataInicio || !v.dataFim) return setError('Indica as datas de início e de fim: os dias de cada cidade contam a partir delas.')
      const m = multi.validar(v)
      if (m) return setError(m)
    }
    if (v.dataInicio && v.dataFim && v.dataFim < v.dataInicio) return setError('A data de fim é anterior à de início.')
    setError('')
    await onSubmit({ ...v, destino: v.destino.trim(), origem: v.origem.trim() })
  }
  const dias = daysBetween(v.dataInicio, v.dataFim)

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {!multi && <Field label="Destino *"><CidadeInput value={v.destino} onChange={(x) => set('destino', x)} placeholder="Roma, Itália" /></Field>}
        <Field label="Origem *"><CidadeInput value={v.origem} onChange={(x) => set('origem', x)} placeholder="Lisboa" /></Field>
        <Field label="Título (opcional)"><input value={v.titulo} onChange={(e) => set('titulo', e.target.value)} /></Field>
        <Field label="Orçamento total (opcional)">
          <div className="flex gap-2">
            <input type="number" min={0} value={v.orcamentoTotal ?? ''} onChange={(e) => set('orcamentoTotal', e.target.value === '' ? undefined : Number(e.target.value))} />
            <select className="w-24" aria-label="Moeda" value={v.moeda} onChange={(e) => set('moeda', e.target.value)}>
              {['EUR', 'USD', 'GBP', 'BRL', 'CHF'].map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
        </Field>
        <Field label="Data de início"><input type="date" value={v.dataInicio ?? ''} onChange={(e) => set('dataInicio', e.target.value || undefined)} /></Field>
        <Field label="Data de fim" hint={dias ? `${dias} dia(s)` : undefined}><input type="date" value={v.dataFim ?? ''} min={v.dataInicio} onChange={(e) => set('dataFim', e.target.value || undefined)} /></Field>
      </div>
      {multi?.node}
      <label className="flex items-center gap-2"><input type="checkbox" checked={v.flexivel} onChange={(e) => set('flexivel', e.target.checked)} /> Datas flexíveis</label>
      {v.flexivel && <p className="text-sm text-slate-600 dark:text-slate-300">Ainda a escolher as datas? <Link className="font-medium text-sky-700 underline dark:text-sky-400" to={`/melhor-semana${v.destino.trim() ? `?destino=${encodeURIComponent(v.destino.trim())}` : ''}`}>Descobre a semana mais barata</Link> para este destino.</p>}

      <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <legend className="px-1 text-sm font-semibold">Perfil do viajante</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo">
            <select value={v.perfil.tipo} onChange={(e) => setPerfil({ tipo: e.target.value as TravelerProfile['tipo'] })}>
              <option value="solo">Solo</option><option value="casal">Casal</option><option value="familia">Família</option><option value="amigos">Amigos</option>
            </select>
          </Field>
          <Field label="Ritmo">
            <select value={v.perfil.ritmo} onChange={(e) => setPerfil({ ritmo: e.target.value as TravelerProfile['ritmo'] })}>
              <option value="calmo">Calmo</option><option value="moderado">Moderado</option><option value="intenso">Intenso</option>
            </select>
          </Field>
          <Field label="Adultos"><input type="number" min={1} value={v.perfil.adultos} onChange={(e) => setPerfil({ adultos: Math.max(1, Number(e.target.value) || 1) })} /></Field>
          <Field label="Crianças"><input type="number" min={0} value={v.perfil.criancas} onChange={(e) => setPerfil({ criancas: Math.max(0, Number(e.target.value) || 0) })} /></Field>
          <Field label="Nacionalidade" hint="Para os requisitos de documentação e vistos">
            <select value={v.perfil.nacionalidade} onChange={(e) => setPerfil({ nacionalidade: e.target.value })}>
              {!NACIONALIDADES.some(([c]) => c === v.perfil.nacionalidade) && <option value={v.perfil.nacionalidade}>{v.perfil.nacionalidade}</option>}
              {NACIONALIDADES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </Field>
          <Field label="Dieta / restrições"><input value={v.perfil.dieta ?? ''} onChange={(e) => setPerfil({ dieta: e.target.value || undefined })} placeholder="vegetariano, sem glúten…" /></Field>
        </div>
        <div>
          <span className="text-sm font-medium">Interesses</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {INTERESSES.map((i) => {
              const on = v.perfil.interesses.includes(i)
              return (
                <button type="button" key={i} aria-pressed={on}
                  onClick={() => setPerfil({ interesses: on ? v.perfil.interesses.filter((x) => x !== i) : [...v.perfil.interesses, i] })}
                  className={`rounded-full border px-3 py-1 text-sm ${on ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 dark:border-slate-600'}`}>{i}</button>
              )
            })}
          </div>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={v.perfil.mobilidadeReduzida} onChange={(e) => setPerfil({ mobilidadeReduzida: e.target.checked })} /> Mobilidade reduzida</label>
      </fieldset>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="submit">{submitLabel}</Button>
    </form>
  )
}
