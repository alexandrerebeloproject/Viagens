import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import TripForm, { type TripFormValues } from './TripForm'
import { Button } from './ui/Button'
import { Field } from './ui/Field'
import { daysBetween } from '@/lib/format'
import { guardarRoteiro, noitesEtapa, novaEtapaForm, validarEtapas, type EtapaForm } from '@/lib/roteiro'
import type { Trip } from '@/lib/types'

interface Props { initial: TripFormValues; etapasIniciais?: EtapaForm[]; regressoInicial?: boolean; existente?: Trip; submitLabel: string; onDone: (t: Trip) => void }

/** Formulário de roteiro com várias cidades: cada cidade tem o seu intervalo de dias. */
export default function RoteiroForm({ initial, etapasIniciais, regressoInicial = true, existente, submitLabel, onDone }: Props) {
  const [etapas, setEtapas] = useState<EtapaForm[]>(etapasIniciais ?? [{ ...novaEtapaForm(), cidade: '' }, novaEtapaForm({ id: '', cidade: '', diaInicio: 1, diaFim: 3 })])
  const [regresso, setRegresso] = useState(regressoInicial)
  const alterar = (id: string, p: Partial<EtapaForm>) => setEtapas((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)))
  const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0))

  const node = (
    <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <legend className="px-1 text-sm font-semibold">Cidades e dias *</legend>
      <p className="text-xs text-slate-500">Para cada cidade indica de que dia a que dia ficas (os dias contam a partir da data de início). O dia em que sais de uma cidade pode ser o dia em que chegas à seguinte: ex. Milão 1–3, Veneza 3–5. Cada cidade fica com os seus hotéis, transportes, atrações e itinerário.</p>
      <ol className="space-y-2">
        {etapas.map((e, i) => (
          <li key={e.id} className="grid grid-cols-[1fr_4.5rem_4.5rem_auto] items-end gap-2">
            <Field label={`Cidade ${i + 1}`}><input value={e.cidade} onChange={(ev) => alterar(e.id, { cidade: ev.target.value })} placeholder="Milão" /></Field>
            <Field label="Do dia"><input type="number" min={1} value={e.diaInicio} onChange={(ev) => alterar(e.id, { diaInicio: num(ev.target.value) })} /></Field>
            <Field label="Ao dia"><input type="number" min={1} value={e.diaFim} onChange={(ev) => alterar(e.id, { diaFim: num(ev.target.value) })} /></Field>
            <button type="button" aria-label={`Remover cidade ${i + 1}`} className="pb-2" onClick={() => setEtapas((l) => l.filter((x) => x.id !== e.id))}><Trash2 size={16} className="text-red-600" /></button>
            <p className="col-span-4 -mt-1 text-xs text-slate-500">{noitesEtapa(e)} noite(s)</p>
          </li>
        ))}
      </ol>
      <Button type="button" variant="secondary" onClick={() => setEtapas((l) => [...l, novaEtapaForm(l[l.length - 1])])}><Plus size={16} />Adicionar cidade</Button>
      <label className="flex items-center gap-2"><input type="checkbox" checked={regresso} onChange={(ev) => setRegresso(ev.target.checked)} /> Regresso à origem no fim (inclui a viagem de volta)</label>
    </fieldset>
  )

  return (
    <TripForm
      initial={initial}
      submitLabel={submitLabel}
      multi={{ node, validar: (v) => validarEtapas(etapas, daysBetween(v.dataInicio, v.dataFim) ?? 0) }}
      onSubmit={async (v) => {
        const { destino: _d, ...resto } = v
        void _d
        onDone(await guardarRoteiro({ ...resto, regresso }, etapas, existente))
      }}
    />
  )
}
