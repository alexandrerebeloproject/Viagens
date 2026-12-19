import { useState } from 'react'
import ModuleRunner from '@/components/ModuleRunner'
import PriceTag from '@/components/PriceTag'
import ChooseBox from '@/components/ChooseBox'
import AdicionarEscolha from '@/components/AdicionarEscolha'
import ReservarMenu from '@/components/ReservarMenu'
import { norm } from '@/lib/nomes'
import Disclaimer from '@/components/Disclaimer'
import { Section } from '@/components/Section'
import { Map } from '@/components/Lazy'
import { Button } from '@/components/ui/Button'
import { mapsSearchUrl, monumentUrl, tripAdvisorUrl } from '@/lib/deeplinks'
import { updateModuleData } from '@/lib/db'
import { CATEGORIA_LABEL, addToItinerary, groupByCategoria, isGratis, linksDaExperiencia, topValue, valueIndex } from '@/lib/experiencesView'
import { experiencesDef } from '@/lib/modules/experiences'
import { hotelBaseCoords, recomputeDayTravel } from '@/lib/modules/itinerary'
import type { Categoria, Experience, ExperiencesData } from '@/lib/schemas/experiences'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Dia cuja zona coincide com o bairro/local da experiência; senão o dia com menos atividades. */
export function diaSugerido(it: ItineraryData, exp: Experience): number {
  const alvo = [exp.local.bairro, exp.local.nome].filter(Boolean).map((x) => norm(x!))
  const porZona = it.dias.find((d) => { const z = norm(d.zona ?? ''); return !!z && alvo.some((a) => a && (z.includes(a) || a.includes(z) || z.split(' ').some((w) => w.length > 3 && a.includes(w)))) })
  if (porZona) return porZona.numero
  return [...it.dias].sort((a, b) => a.blocos.length - b.blocos.length)[0]?.numero ?? 1
}

function AddToItinerary({ exp, trip }: { exp: Experience; trip: Trip }) {
  const itinerario = trip.modules.itinerary?.data as ItineraryData | undefined
  const [dia, setDia] = useState<number>(() => (itinerario ? diaSugerido(itinerario, exp) : 1))
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const sugerido = itinerario ? diaSugerido(itinerario, exp) : undefined
  if (!itinerario) return <p className="text-xs text-slate-500">Gera primeiro o itinerário para poderes adicionar esta experiência a um dia.</p>

  const add = async () => {
    setBusy(true)
    try {
      const novo = addToItinerary(itinerario, dia, exp, trip.destino)
      const diaNovo = novo.dias.find((d) => d.numero === dia)!
      const hora = diaNovo.blocos.find((b) => b.atividade === exp.nome)?.hora ?? ''
      // recalcula as deslocações do dia com o novo bloco (usa coordenadas, se existirem)
      const recalc = await recomputeDayTravel(diaNovo, hotelBaseCoords(trip, itinerario.hotelBase?.nome)).catch(() => diaNovo)
      await updateModuleData<ItineraryData>(trip.id, 'itinerary', () => ({ ...novo, dias: novo.dias.map((d) => (d.numero === dia ? recalc : d)) }))
      setMsg(`Adicionada ao dia ${dia} às ${hora}.`)
    } catch {
      setMsg('Não foi possível adicionar ao itinerário.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1 text-xs">Dia
        <select aria-label={`Dia para ${exp.nome}`} className="w-auto py-1" value={dia} onChange={(e) => setDia(Number(e.target.value))}>
          {itinerario.dias.map((d) => <option key={d.numero} value={d.numero}>{d.numero} — {d.zona}{d.numero === sugerido ? ' (sugerido)' : ''}</option>)}
        </select>
      </label>
      <Button variant="secondary" className="px-3 py-1 text-xs" disabled={busy} onClick={() => void add()}>Adicionar ao itinerário</Button>
      {msg && <span role="status" className="text-xs text-green-700">{msg}</span>}
    </div>
  )
}

function Card({ exp, trip, indice }: { exp: Experience; trip: Trip; indice: number }) {
  return (
    <li className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold"><a href={monumentUrl(exp.nome, trip.destino, exp.local.url)} target="_blank" rel="noopener noreferrer" title="Abrir a página oficial" className="underline decoration-dotted underline-offset-2 hover:text-sky-700 dark:text-sky-400">{exp.nome}</a></h4>
          <p className="text-xs text-slate-500">{CATEGORIA_LABEL[exp.categoria]} · {exp.local.bairro ?? exp.local.nome} · {exp.duracao}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {exp.poucoConhecida && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-900">joia escondida</span>}
          {isGratis(exp) && <span className="rounded bg-green-100 px-1.5 py-0.5 text-green-900">grátis</span>}
          <span className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-700" title="Pontuação da experiência (1-10)">★ {exp.pontuacaoExperiencia}/10</span>
          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900" title="Índice de valor = pontuação / ln(preço + 10)">valor {indice}</span>
        </div>
      </div>
      <p className="text-sm">{exp.descricao}</p>
      <p className="text-sm"><PriceTag money={exp.preco} /> · <span className="text-slate-500">Reservar: {exp.ondeReservar}</span></p>
      <div className="flex flex-wrap items-center gap-2">
        <ChooseBox trip={trip} c={{ categoria: 'atividade', nome: exp.nome, money: exp.preco, unidade: 'pessoa', link: monumentUrl(exp.nome, trip.destino, exp.local.url) }} />
        <ReservarMenu links={[...linksDaExperiencia(exp, trip.destino), { id: 'ta', label: 'TripAdvisor', url: tripAdvisorUrl(`${exp.nome} ${trip.destino}`) }, { id: 'maps', label: 'Mapa', url: mapsSearchUrl(`${exp.nome}, ${trip.destino}`) }]} />
      </div>
      <AddToItinerary exp={exp} trip={trip} />
    </li>
  )
}

function Content({ d, trip }: { d: ExperiencesData; trip: Trip }) {
  const grupos = groupByCategoria(d.experiencias)
  const cats = Object.keys(grupos) as Categoria[]
  const [cat, setCat] = useState<Categoria | 'todas'>('todas')
  const lista = cat === 'todas' ? [...d.experiencias].sort((a, b) => valueIndex(b) - valueIndex(a)) : grupos[cat] ?? []
  const top = topValue(d, 5)
  const markers = d.experiencias.filter((e) => e.local.lat != null && e.local.lon != null)
    .map((e) => ({ id: e.nome, lat: e.local.lat!, lon: e.local.lon!, label: e.nome, kind: 'outro' as const, detail: CATEGORIA_LABEL[e.categoria] }))

  return (
    <div className="space-y-4">
      <Section title="Melhor relação entre preço e experiência">
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {top.map(({ exp, indice, motivo }) => (
            <li key={exp.nome}>
              <strong>{exp.nome}</strong> — <PriceTag money={exp.preco} />{isGratis(exp) && <span className="ml-1 rounded bg-green-100 px-1.5 text-xs text-green-900">grátis</span>}
              <span className="text-xs text-slate-500"> · valor {indice}</span>
              {motivo && <><br /><span className="text-slate-500">{motivo}</span></>}
            </li>
          ))}
        </ol>
        <p className="text-xs text-slate-500">Ordenado por índice de valor = pontuação ÷ ln(preço + 10), calculado pela app.</p>
      </Section>

      <div role="tablist" aria-label="Categorias" className="flex flex-wrap gap-2">
        {(['todas', ...cats] as const).map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)}
            className={cn('rounded-full px-3 py-1 text-sm', cat === c ? 'bg-sky-600 text-white' : 'bg-slate-200 dark:bg-slate-700')}>
            {c === 'todas' ? `Todas (${d.experiencias.length})` : `${CATEGORIA_LABEL[c]} (${grupos[c]?.length ?? 0})`}
          </button>
        ))}
      </div>
      <ul role="tabpanel" className="space-y-3">{lista.map((e) => <Card key={e.nome} exp={e} trip={trip} indice={valueIndex(e)} />)}</ul>

      <AdicionarEscolha trip={trip} categoria="atividade" rotulo="Adicionar uma atividade minha" />
      <Section title="Mapa das experiências"><Map markers={markers} /></Section>
      <Disclaimer />
    </div>
  )
}

export default function Experiences({ trip }: { trip: Trip }) {
  return (
    <ModuleRunner trip={trip} def={experiencesDef} title="Experiências únicas">
      {(d) => <Content d={d} trip={trip} />}
    </ModuleRunner>
  )
}
