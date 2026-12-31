import { useState } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { confirmar } from '@/lib/dialogs'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BellRing, Check, Pencil, Plus, Trash2 } from 'lucide-react'
import Ficheiros from '@/components/Ficheiros'
import Despesas from '@/components/Despesas'
import Lembretes from '@/components/Lembretes'
import MapaDoDia from '@/components/MapaDoDia'
import Partilhar from '@/components/Partilhar'
import { downloadText } from '@/lib/download'
import { buildIcsPlano } from '@/lib/export/ics'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { db } from '@/lib/db'
import { CATEGORIA_ESCOLHA } from '@/lib/escolhas'
import { formatDate, formatMoney } from '@/lib/format'
import { agruparPorDia, editarPlano, escolhasNovas, novoItem, novosDoRoteiro } from '@/lib/planoFinal'
import type { ItemPlano, Trip } from '@/lib/types'
import { cn } from '@/lib/utils'

const CATS = Object.keys(CATEGORIA_ESCOLHA) as ItemPlano['categoria'][]

function Formulario({ inicial, onGuardar, onCancelar }: { inicial: ItemPlano; onGuardar: (i: ItemPlano) => void; onCancelar: () => void }) {
  const [v, setV] = useState(inicial)
  const set = <K extends keyof ItemPlano>(k: K, val: ItemPlano[K]) => setV((x) => ({ ...x, [k]: val }))
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (v.titulo.trim()) onGuardar({ ...v, titulo: v.titulo.trim() }) }}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Nome"><input value={v.titulo} onChange={(e) => set('titulo', e.target.value)} required /></Field>
        <Field label="Tipo"><select value={v.categoria} onChange={(e) => set('categoria', e.target.value as ItemPlano['categoria'])}>{CATS.map((c) => <option key={c} value={c}>{CATEGORIA_ESCOLHA[c]}</option>)}</select></Field>
        <Field label="Data"><input type="date" value={v.data ?? ''} onChange={(e) => set('data', e.target.value || undefined)} /></Field>
        <Field label="Hora"><input type="time" value={v.hora ?? ''} onChange={(e) => set('hora', e.target.value || undefined)} /></Field>
        <Field label="Local / morada"><input value={v.local ?? ''} onChange={(e) => set('local', e.target.value || undefined)} /></Field>
        <Field label="Nº de reserva / código"><input value={v.referencia ?? ''} onChange={(e) => set('referencia', e.target.value || undefined)} /></Field>
        <Field label="Preço total"><input type="number" min={0} step="0.01" value={v.preco ?? ''} onChange={(e) => set('preco', e.target.value === '' ? undefined : Number(e.target.value))} /></Field>
        <Field label="Link"><input value={v.link ?? ''} onChange={(e) => set('link', e.target.value || undefined)} placeholder="https://…" /></Field>
        <Field label="Cancelamento grátis até" hint="Recebes um aviso nos dias anteriores"><input type="date" value={v.cancelarAte ?? ''} onChange={(e) => set('cancelarAte', e.target.value || undefined)} /></Field>
      </div>
      <Field label="Notas"><textarea rows={2} value={v.notas ?? ''} onChange={(e) => set('notas', e.target.value || undefined)} /></Field>
      <div className="flex gap-2"><Button type="submit"><Check size={16} />Guardar</Button><Button type="button" variant="secondary" onClick={onCancelar}>Cancelar</Button></div>
    </form>
  )
}

function Linha({ trip, i }: { trip: Trip; i: ItemPlano }) {
  const [edit, setEdit] = useState(false)
  const alterar = (n: ItemPlano) => editarPlano(trip.id, (p) => ({ ...p, itens: p.itens.map((x) => (x.id === i.id ? n : x)) }))
  return (
    <li className={cn('space-y-2 rounded-xl border p-3', i.reservado ? 'border-green-500 bg-green-50/60 dark:bg-green-950/30' : 'border-slate-200 dark:border-slate-700')}>
      {edit ? <Formulario inicial={i} onCancelar={() => setEdit(false)} onGuardar={(n) => { void alterar(n); setEdit(false) }} /> : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="text-sm">
              <p className="font-medium">{i.hora && <span className="mr-2 font-mono">{i.hora}</span>}
                {i.link?.startsWith('https://') ? <a href={i.link} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted">{i.titulo}</a> : i.titulo}
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal dark:bg-slate-700">{CATEGORIA_ESCOLHA[i.categoria]}</span>{i.cidade && <span className="ml-1 rounded bg-violet-100 px-1.5 py-0.5 text-xs font-normal text-violet-900">{i.cidade}</span>}</p>
              {i.local && <p className="text-slate-500">{i.local}</p>}
              {i.referencia && <p>Reserva: <strong className="font-mono">{i.referencia}</strong></p>}
              {i.notas && <p className="text-slate-500">{i.notas}</p>}
              {i.cancelarAte && <p className="text-amber-700 dark:text-amber-400">Cancelamento grátis até {formatDate(i.cancelarAte)}</p>}
              {i.preco != null && i.preco > 0 && <p className="text-slate-500">{formatMoney(i.preco, i.moeda ?? trip.moeda)}</p>}
            </div>
            <div className="flex items-center gap-3 text-sm">
              <label className="flex items-center gap-1"><input type="checkbox" className="!w-auto" checked={i.reservado} onChange={(e) => { const v = e.target.checked; void alterar({ ...i, reservado: v }) }} />Reservado</label>
              <button type="button" aria-label={`Editar ${i.titulo}`} onClick={() => setEdit(true)}><Pencil size={16} /></button>
              <button type="button" aria-label={`Remover ${i.titulo}`} onClick={async () => { if (await confirmar(`Remover "${i.titulo}" do plano? Os ficheiros anexados também são apagados.`)) { void editarPlano(trip.id, (p) => ({ ...p, itens: p.itens.filter((x) => x.id !== i.id) })); void db.ficheiros.where('itemId').equals(i.id).delete() } }}><Trash2 size={16} className="text-red-600" /></button>
            </div>
          </div>
          <Ficheiros tripId={trip.id} itemId={i.id} />
        </>
      )}
    </li>
  )
}

export function PlanoFinalView({ trip }: { trip: Trip }) {
  const p = trip.planoFinal!
  const [novo, setNovo] = useState(false)
  const grupos = agruparPorDia(p.itens)
  const novasRot = useLiveQuery(() => (trip.etapas ? novosDoRoteiro(trip).then((l) => l.length) : 0), [trip])
  const novas = trip.etapas ? (novasRot ?? 0) : escolhasNovas(trip).length
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="sobretitulo mb-2">Plano final</p>
          <h1 className="text-4xl font-medium leading-tight text-slate-900 dark:text-white">{trip.titulo}</h1>
          <p className="text-sm text-slate-500">{trip.origem} → {trip.destino}{trip.dataInicio ? ` · ${formatDate(trip.dataInicio)}` : ''}{trip.dataFim ? ` – ${formatDate(trip.dataFim)}` : ''}</p>
          <p className="text-xs text-slate-500">Plano concluído em {formatDate(p.concluidoEm)}. Só se edita à mão: nada aqui é gerado nem substituído pela IA.</p>
        </div>
        <Link className="text-sm underline" to={trip.etapas ? `/viagem/${trip.id}` : `/viagem/${trip.id}/escolhas`}>{trip.etapas ? 'Ver o roteiro' : 'Ver «Minhas escolhas»'}{novas > 0 ? ` (${novas} novo(s) por acrescentar)` : ''}</Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => downloadText(buildIcsPlano(trip), `${trip.titulo.replace(/[^\w-]+/g, '_')}-lembretes.ics`, 'text/calendar;charset=utf-8')}><BellRing size={16} />Calendário com lembretes (.ics)</Button>
      </div>
      <p className="-mt-2 text-xs text-slate-500">Cada item com data, o check-in online dos voos (24 h antes) e o último dia para cancelar sem custos, com alarme. Importa no Google Calendar, Outlook ou iPhone.</p>

      <Lembretes trips={[trip]} />
      <MapaDoDia trip={trip} />
      <Partilhar trip={trip} />

      <Card className="space-y-2">
        <h2 className="font-semibold">Despesas da viagem</h2>
        <Despesas trip={trip} />
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">Documentos gerais</h2>
        <p className="text-xs text-slate-500">Passaportes, seguros, faturas… Os ficheiros ficam guardados só neste dispositivo (funciona sem internet).</p>
        <Ficheiros tripId={trip.id} rotulo="Adicionar documento geral" />
      </Card>

      {grupos.map((g) => (
        <section key={g.data ?? 'sem'} className="space-y-2">
          <h2 className="font-semibold">{g.data ? formatDate(g.data) : 'Sem data'}</h2>
          <ul className="space-y-2">{g.itens.map((i) => <Linha key={i.id} trip={trip} i={i} />)}</ul>
        </section>
      ))}
      {p.itens.length === 0 && <Card><p className="text-sm">O plano está vazio. Adiciona itens abaixo.</p></Card>}

      {novo ? (
        <Card><Formulario inicial={novoItem({ titulo: '' })} onCancelar={() => setNovo(false)} onGuardar={(i) => { void editarPlano(trip.id, (pl) => ({ ...pl, itens: [...pl.itens, i] })); setNovo(false) }} /></Card>
      ) : <Button variant="secondary" onClick={() => setNovo(true)}><Plus size={16} />Adicionar item</Button>}

      <Card className="space-y-1">
        <label htmlFor="notas-plano" className="font-semibold">Notas</label>
        <textarea id="notas-plano" rows={4} defaultValue={p.notas} onBlur={(e) => void editarPlano(trip.id, (pl) => ({ ...pl, notas: e.target.value }))} placeholder="Wi-Fi do hotel, contactos, códigos…" />
      </Card>
    </div>
  )
}

export default function EmViagem() {
  const { id } = useParams()
  const trips = useLiveQuery(() => db.trips.toArray(), [])
  if (!trips) return <p role="status">A carregar…</p>
  if (id) {
    const t = trips.find((x) => x.id === id)
    if (!t?.planoFinal) return <p role="alert">Esta viagem ainda não tem plano final. <Link className="underline" to="/em-viagem">Voltar</Link></p>
    return <PlanoFinalView trip={t} />
  }
  const paisComPlano = new Set(trips.filter((t) => t.etapas && t.planoFinal).map((t) => t.id))
  const com = trips.filter((t) => t.planoFinal && !(t.filhaDe && paisComPlano.has(t.filhaDe)))
  return (
    <div className="space-y-4">
      <PageHeader sobretitulo="Na estrada" titulo="Em viagem">Os teus planos finais com bilhetes, faturas e reservas, tudo num só sítio. Para criar um, abre uma viagem → «Minhas escolhas» → «Concluir plano».</PageHeader>
      <Lembretes trips={com} />
      {com.length === 0 ? <Card><p className="text-sm">Ainda não concluíste nenhum plano.</p></Card> : (
        <ul className="space-y-2">{com.map((t) => (
          <li key={t.id}><Link to={`/em-viagem/${t.id}`} className="vidro block rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-gold/60">
            <p className="font-display text-lg font-semibold">{t.titulo}</p><p className="text-sm text-slate-500">{t.destino} · {t.planoFinal!.itens.length} item(ns){t.dataInicio ? ` · ${formatDate(t.dataInicio)}` : ''}</p></Link></li>
        ))}</ul>
      )}
    </div>
  )
}

