import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmViagem from './EmViagem'
import { createTripObject, db, defaultProfile, deleteTrip, saveTrip } from '@/lib/db'
import { agruparPorDia, concluirPlano, editarPlano } from '@/lib/planoFinal'
import type { Escolha } from '@/lib/types'

const esc = (id: string, nome: string, extra: Partial<Escolha> = {}): Escolha => ({ id, categoria: 'atividade', nome, origem: 'sugerida', preco: 10, moeda: 'EUR', unidade: 'grupo', quantidade: 1, reservado: false, criadaEm: 'x', ...extra })
const mk = () => createTripObject({ origem: 'A', destino: 'Roma', perfil: defaultProfile, dataInicio: '2026-06-01', dataFim: '2026-06-03', escolhas: [esc('1', 'Coliseu', { dia: 2 }), esc('2', 'Hotel X', { categoria: 'hotel' })] })
const view = (path: string) => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/em-viagem" element={<EmViagem />} /><Route path="/em-viagem/:id" element={<EmViagem />} /></Routes></MemoryRouter>)

beforeEach(async () => { await db.trips.clear(); await db.ficheiros.clear() })

describe('plano final', () => {
  it('concluir copia as escolhas; repetir só acrescenta as novas e preserva edições', async () => {
    const t = mk(); await saveTrip(t)
    await concluirPlano(t.id)
    let g = (await db.trips.get(t.id))!
    expect(g.planoFinal!.itens.map((i) => [i.titulo, i.data])).toEqual([['Coliseu', '2026-06-02'], ['Hotel X', '2026-06-01']])
    await editarPlano(t.id, (p) => ({ ...p, itens: p.itens.map((i) => (i.titulo === 'Coliseu' ? { ...i, referencia: 'ABC123' } : i)) }))
    await db.trips.update(t.id, { escolhas: [...g.escolhas!, esc('3', 'Museu')] })
    await concluirPlano(t.id); await concluirPlano(t.id)
    g = (await db.trips.get(t.id))!
    expect(g.planoFinal!.itens).toHaveLength(3)
    expect(g.planoFinal!.itens.find((i) => i.titulo === 'Coliseu')!.referencia).toBe('ABC123')
  })

  it('agrupa por data com os itens sem data no fim', () => {
    const g = agruparPorDia([{ id: 'a', categoria: 'outro', titulo: 'a', reservado: false }, { id: 'b', categoria: 'outro', titulo: 'b', data: '2026-06-02', hora: '10:00', reservado: false }, { id: 'c', categoria: 'outro', titulo: 'c', data: '2026-06-02', hora: '09:00', reservado: false }])
    expect(g.map((x) => x.data)).toEqual(['2026-06-02', undefined])
    expect(g[0].itens.map((i) => i.titulo)).toEqual(['c', 'b'])
  })

  it('lista os planos, anexa e apaga ficheiros; apagar a viagem apaga os ficheiros', async () => {
    const t = mk(); await saveTrip(t); await concluirPlano(t.id)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    view(`/em-viagem/${t.id}`)
    expect(await screen.findByText('Coliseu')).toBeInTheDocument()
    const input = screen.getAllByLabelText('Anexar ficheiros')[0]
    await userEvent.upload(input, new File(['pdf'], 'bilhete.pdf', { type: 'application/pdf' }))
    expect(await screen.findByText('bilhete.pdf')).toBeInTheDocument()
    expect(await db.ficheiros.count()).toBe(1)
    await userEvent.click(screen.getByRole('button', { name: 'Apagar bilhete.pdf' }))
    await waitFor(async () => expect(await db.ficheiros.count()).toBe(0))
    await userEvent.upload(screen.getByLabelText('Adicionar documento geral'), new File(['x'], 'seguro.pdf', { type: 'application/pdf' }))
    await waitFor(async () => expect(await db.ficheiros.count()).toBe(1))
    await deleteTrip(t.id)
    expect(await db.ficheiros.count()).toBe(0)
  })

  it('edita um item à mão', async () => {
    const t = mk(); await saveTrip(t); await concluirPlano(t.id)
    view(`/em-viagem/${t.id}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Coliseu' }))
    await userEvent.type(screen.getByLabelText(/Nº de reserva/), 'XYZ9')
    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }))
    await waitFor(async () => expect((await db.trips.get(t.id))!.planoFinal!.itens[0].referencia).toBe('XYZ9'))
    expect(await screen.findByText('XYZ9')).toBeInTheDocument()
  })

  it('a lista mostra só viagens com plano final', async () => {
    const t = mk(); await saveTrip(t); await saveTrip(createTripObject({ origem: 'A', destino: 'Paris', perfil: defaultProfile })); await concluirPlano(t.id)
    view('/em-viagem')
    expect(await screen.findByText('Viagem a Roma')).toBeInTheDocument()
    expect(screen.queryByText('Viagem a Paris')).not.toBeInTheDocument()
  })
})
