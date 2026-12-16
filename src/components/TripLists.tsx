import { useState, type FormEvent } from 'react'
import { ExternalLink, Trash2 } from 'lucide-react'
import { Button } from './ui/Button'
import { newId, patchTrip } from '@/lib/db'
import { formatDate } from '@/lib/format'
import type { Booking, BookingState, BookingType, ChecklistCategory, Trip } from '@/lib/types'

export const BOOKING_TIPOS: BookingType[] = ['voo', 'hotel', 'comboio', 'autocarro', 'carro', 'atividade', 'restaurante', 'seguro', 'outro']
export const BOOKING_ESTADOS: [BookingState, string][] = [['por_reservar', 'Por reservar'], ['reservado', 'Reservado'], ['pago', 'Pago'], ['cancelado', 'Cancelado']]
export const CHECK_CATEGORIAS: ChecklistCategory[] = ['documentos', 'saude', 'bagagem', 'reservas', 'dinheiro', 'tecnologia', 'outro']

export function BookingsManager({ trip }: { trip: Trip }) {
  const [f, setF] = useState({ tipo: 'hotel' as BookingType, descricao: '', data: '', hora: '', preco: '', referencia: '', link: '' })
  const set = (b: Booking[]) => patchTrip(trip.id, () => ({ bookings: b }))
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!f.descricao.trim()) return
    const b: Booking = {
      id: newId(), tipo: f.tipo, descricao: f.descricao.trim(), data: f.data, hora: f.hora || undefined, estado: 'por_reservar',
      preco: f.preco ? Number(f.preco) : undefined, moeda: trip.moeda, referencia: f.referencia || undefined, link: f.link.startsWith('https://') ? f.link : undefined,
    }
    void set([...trip.bookings, b]); setF({ ...f, descricao: '', preco: '', referencia: '', link: '' })
  }
  const ordenadas = [...trip.bookings].sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999'))
  return (
    <div className="space-y-3">
      <ul className="space-y-2 text-sm">
        {ordenadas.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
            <span className="rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">{b.tipo}</span>
            <span className="min-w-40 flex-1"><strong>{b.descricao}</strong>
              <span className="block text-xs text-slate-500">{b.data ? formatDate(b.data) : 'sem data'}{b.hora ? ` ${b.hora}` : ''}{b.referencia ? ` · ref. ${b.referencia}` : ''}{b.preco != null ? ` · ${b.preco} ${b.moeda ?? ''}` : ''}{b.notas ? ` · ${b.notas}` : ''}</span></span>
            <select aria-label={`Estado de ${b.descricao}`} className="w-auto py-1" value={b.estado}
              onChange={(e) => void set(trip.bookings.map((x) => (x.id === b.id ? { ...x, estado: e.target.value as BookingState } : x)))}>
              {BOOKING_ESTADOS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            {b.link && <a href={b.link} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${b.descricao}`} className="text-sky-700 dark:text-sky-400"><ExternalLink size={14} /></a>}
            <button aria-label={`Remover reserva ${b.descricao}`} onClick={() => void set(trip.bookings.filter((x) => x.id !== b.id))} className="text-slate-500 hover:text-red-600"><Trash2 size={14} /></button>
          </li>
        ))}
        {!ordenadas.length && <li className="text-slate-500">Sem reservas registadas.</li>}
      </ul>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2 text-sm">
        <label>Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as BookingType })}>{BOOKING_TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="min-w-48 flex-1">Descrição<input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Hotel Scala, 3 noites" /></label>
        <label>Data<input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
        <label>Hora<input type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></label>
        <label>Preço<input type="number" min={0} className="w-24" value={f.preco} onChange={(e) => setF({ ...f, preco: e.target.value })} /></label>
        <label>Referência<input className="w-32" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></label>
        <label>Link (https)<input className="w-40" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></label>
        <Button type="submit">Adicionar reserva</Button>
      </form>
    </div>
  )
}

export function ChecklistManager({ trip }: { trip: Trip }) {
  const [texto, setTexto] = useState('')
  const [cat, setCat] = useState<ChecklistCategory>('outro')
  const set = (c: Trip['checklist']) => patchTrip(trip.id, () => ({ checklist: c }))
  const feitos = trip.checklist.filter((c) => c.feito).length
  return (
    <div className="space-y-2 text-sm">
      <p className="text-xs text-slate-500" role="status">{feitos} de {trip.checklist.length} concluídos</p>
      {CHECK_CATEGORIAS.map((k) => {
        const itens = trip.checklist.filter((c) => c.categoria === k)
        if (!itens.length) return null
        return (
          <div key={k}><p className="font-medium capitalize">{k}</p>
            <ul>{itens.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <label className="flex flex-1 items-center gap-2"><input type="checkbox" checked={c.feito} onChange={() => void set(trip.checklist.map((x) => (x.id === c.id ? { ...x, feito: !x.feito } : x)))} />
                  <span className={c.feito ? 'text-slate-400 line-through' : ''}>{c.texto}{c.prazo && <span className="text-xs text-slate-500"> · até {formatDate(c.prazo)}</span>}</span></label>
                <button aria-label={`Remover ${c.texto}`} onClick={() => void set(trip.checklist.filter((x) => x.id !== c.id))} className="text-slate-500 hover:text-red-600"><Trash2 size={14} /></button>
              </li>))}</ul></div>
        )
      })}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!texto.trim()) return; void set([...trip.checklist, { id: newId(), categoria: cat, texto: texto.trim(), feito: false }]); setTexto('') }}>
        <select aria-label="Categoria" className="w-auto" value={cat} onChange={(e) => setCat(e.target.value as ChecklistCategory)}>{CHECK_CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
        <input aria-label="Novo item" className="min-w-48 flex-1" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Novo item da checklist" />
        <Button type="submit" variant="secondary">Adicionar</Button>
      </form>
    </div>
  )
}

export function ContactsManager({ trip }: { trip: Trip }) {
  const [f, setF] = useState({ nome: '', telefone: '', nota: '' })
  const lista = trip.contactos ?? []
  const set = (c: NonNullable<Trip['contactos']>) => patchTrip(trip.id, () => ({ contactos: c }))
  return (
    <div className="space-y-2 text-sm">
      <ul className="space-y-1">
        {lista.map((c) => (
          <li key={c.id} className="flex items-center gap-2">
            <span className="flex-1"><strong>{c.nome}</strong>{c.telefone && <> · <a className="text-sky-700 dark:text-sky-400 underline" href={`tel:${c.telefone.replace(/[^\d+]/g, '')}`}>{c.telefone}</a></>}{c.nota && <span className="text-slate-500"> · {c.nota}</span>}</span>
            <button aria-label={`Remover contacto ${c.nome}`} onClick={() => void set(lista.filter((x) => x.id !== c.id))} className="text-slate-500 hover:text-red-600"><Trash2 size={14} /></button>
          </li>))}
        {!lista.length && <li className="text-slate-500">Sem contactos. Gera o Plano total para receber sugestões ou adiciona os teus.</li>}
      </ul>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!f.nome.trim()) return; void set([...lista, { id: newId(), nome: f.nome.trim(), telefone: f.telefone || undefined, nota: f.nota || undefined }]); setF({ nome: '', telefone: '', nota: '' }) }}>
        <input aria-label="Nome do contacto" placeholder="Nome" className="w-auto min-w-36 flex-1" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
        <input aria-label="Telefone" placeholder="Telefone" className="w-auto min-w-36 flex-1" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} />
        <input aria-label="Nota do contacto" placeholder="Nota" className="w-auto min-w-36 flex-1" value={f.nota} onChange={(e) => setF({ ...f, nota: e.target.value })} />
        <Button type="submit" variant="secondary">Adicionar contacto</Button>
      </form>
    </div>
  )
}
