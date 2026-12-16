import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from './ui/Button'
import { Field } from './ui/Field'
import { patchTrip, updateModuleData } from '@/lib/db'
import { CATEGORIAS_ESCOLHA, CATEGORIA_ESCOLHA, UNIDADE_LABEL, noitesDa } from '@/lib/escolhas'
import { addToItinerary } from '@/lib/experiencesView'
import { hotelBaseCoords, recomputeDayTravel } from '@/lib/modules/itinerary'
import { safeHttpsUrl } from '@/lib/deeplinks'
import type { Experience } from '@/lib/schemas/experiences'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { CategoriaEscolha, Escolha, Trip, UnidadePreco } from '@/lib/types'

const UNIDADE_POR_CATEGORIA: Record<CategoriaEscolha, UnidadePreco> = { hotel: 'noite', transporte: 'pessoa', atividade: 'pessoa', restaurante: 'pessoa', outro: 'grupo' }

/** Formulário para acrescentar uma opção tua (que a app não sugeriu). Pode também entrar num dia do itinerário. */
export default function AdicionarEscolha({ trip, categoria = 'atividade', dia, rotulo = 'Adicionar opção minha' }: { trip: Trip; categoria?: CategoriaEscolha; dia?: number; rotulo?: string }) {
  const itinerario = trip.modules.itinerary?.data as ItineraryData | undefined
  const [aberto, setAberto] = useState(false)
  const [cat, setCat] = useState<CategoriaEscolha>(categoria)
  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('')
  const [unidade, setUnidade] = useState<UnidadePreco>(UNIDADE_POR_CATEGORIA[categoria])
  const [quantidade, setQuantidade] = useState(categoria === 'hotel' ? noitesDa(trip) : 1)
  const [diaSel, setDiaSel] = useState<number | ''>(dia ?? '')
  const [noItinerario, setNoItinerario] = useState(true)
  const [link, setLink] = useState('')
  const [notas, setNotas] = useState('')
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')

  const mudaCategoria = (c: CategoriaEscolha) => { setCat(c); setUnidade(UNIDADE_POR_CATEGORIA[c]); setQuantidade(c === 'hotel' ? noitesDa(trip) : 1) }
  const podeItinerario = !!itinerario && diaSel !== '' && (cat === 'atividade' || cat === 'restaurante')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErro(''); setMsg('')
    if (!nome.trim()) return setErro('Indica o nome.')
    const valor = preco.trim() === '' ? 0 : Number(preco.replace(',', '.'))
    if (!Number.isFinite(valor) || valor < 0) return setErro('O preço tem de ser um número igual ou superior a 0.')
    const nova: Escolha = {
      id: crypto.randomUUID(), categoria: cat, nome: nome.trim(), origem: 'manual', preco: valor, moeda: trip.moeda, precoAjustado: true,
      unidade, quantidade: Math.max(1, quantidade || 1), ...(diaSel !== '' ? { dia: diaSel } : {}),
      ...(safeHttpsUrl(link.trim()) ? { link: safeHttpsUrl(link.trim()) } : {}), ...(notas.trim() ? { notas: notas.trim() } : {}),
      reservado: false, criadaEm: new Date().toISOString(),
    }
    await patchTrip(trip.id, (t) => ({ escolhas: [...(t.escolhas ?? []), nova] }))
    let extra = ''
    if (podeItinerario && noItinerario && itinerario) {
      try {
        const exp: Experience = {
          nome: nova.nome, categoria: 'cultura', descricao: nova.notas ?? 'Adicionada por ti.', preco: { min: valor, max: valor, moeda: trip.moeda },
          duracao: cat === 'restaurante' ? '1h15' : '1h30', local: { nome: nova.nome }, ondeReservar: 'sem reserva', pontuacaoExperiencia: 5, poucoConhecida: false,
        }
        const novo = addToItinerary(itinerario, diaSel, exp, trip.destino)
        const diaNovo = novo.dias.find((d) => d.numero === diaSel)!
        const recalc = await recomputeDayTravel(diaNovo, hotelBaseCoords(trip, itinerario.hotelBase?.nome)).catch(() => diaNovo)
        await updateModuleData<ItineraryData>(trip.id, 'itinerary', () => ({ ...novo, dias: novo.dias.map((d) => (d.numero === diaSel ? recalc : d)) }))
        extra = ` e ao dia ${diaSel} do itinerário`
      } catch { extra = ' (não foi possível pô-la no itinerário)' }
    }
    setMsg(`«${nova.nome}» adicionada às tuas escolhas${extra}.`)
    setNome(''); setPreco(''); setLink(''); setNotas('')
  }

  return (
    <div className="space-y-2">
      <Button type="button" variant="secondary" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}><Plus size={16} />{rotulo}</Button>
      {msg && <p role="status" className="text-sm text-green-700">{msg}</p>}
      {aberto && (
        <form onSubmit={(e) => void submit(e)} aria-label="Adicionar opção" className="grid gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2">
          <Field label="Tipo">
            <select value={cat} onChange={(e) => mudaCategoria(e.target.value as CategoriaEscolha)}>{CATEGORIAS_ESCOLHA.map((c) => <option key={c} value={c}>{CATEGORIA_ESCOLHA[c]}</option>)}</select>
          </Field>
          <Field label="Nome *"><input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Castelo de Sant'Angelo" /></Field>
          <Field label={`Preço (${trip.moeda})`}><input inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="0" /></Field>
          <Field label="O preço é…">
            <select value={unidade} onChange={(e) => setUnidade(e.target.value as UnidadePreco)}>{(Object.keys(UNIDADE_LABEL) as UnidadePreco[]).map((u) => <option key={u} value={u}>{UNIDADE_LABEL[u]}</option>)}</select>
          </Field>
          <Field label={unidade === 'noite' ? 'Noites' : 'Quantidade'}><input type="number" min={1} value={quantidade} onChange={(e) => setQuantidade(Number(e.target.value))} /></Field>
          <Field label="Dia da viagem (opcional)">
            <select value={diaSel} onChange={(e) => setDiaSel(e.target.value === '' ? '' : Number(e.target.value))}>
              <option value="">Sem dia</option>
              {(itinerario?.dias ?? []).map((d) => <option key={d.numero} value={d.numero}>Dia {d.numero} — {d.zona}</option>)}
            </select>
          </Field>
          <Field label="Ligação (opcional, https)"><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" /></Field>
          <Field label="Notas (opcional)"><input value={notas} onChange={(e) => setNotas(e.target.value)} /></Field>
          {podeItinerario && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={noItinerario} onChange={(e) => setNoItinerario(e.target.checked)} />Pôr também no itinerário (dia {diaSel})</label>}
          {erro && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{erro}</p>}
          <div className="sm:col-span-2"><Button type="submit">Adicionar às minhas escolhas</Button></div>
        </form>
      )}
    </div>
  )
}
