import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import NewTrip from './NewTrip'
import Roteiro from './trip/Roteiro'
import Ligacoes from './trip/Ligacoes'
import { db, defaultProfile } from '@/lib/db'
import { guardarRoteiro } from '@/lib/roteiro'
import { hashInputs } from '@/lib/llm/hash'
import type { ConnectionsData } from '@/lib/schemas/connections'

beforeEach(async () => { await db.trips.clear() })

describe('roteiro (UI)', () => {
  it('cria um roteiro com várias cidades e dias a partir de «Nova viagem»', async () => {
    const u = userEvent.setup()
    render(<MemoryRouter initialEntries={['/nova']}><Routes><Route path="/nova" element={<NewTrip />} /><Route path="/viagem/:id" element={<p>aberto</p>} /></Routes></MemoryRouter>)
    await u.click(screen.getByRole('tab', { name: /Várias cidades/ }))
    await u.type(screen.getByLabelText('Origem *'), 'Lisboa')
    await u.type(screen.getByLabelText('Data de início'), '2026-06-01')
    await u.type(screen.getByLabelText(/Data de fim/), '2026-06-09')
    await u.type(screen.getByLabelText('Cidade 1'), 'Milão')
    await u.type(screen.getByLabelText('Cidade 2'), 'Veneza')
    await u.click(screen.getByRole('button', { name: 'Criar roteiro' })) // 1–3 e 3–5: o último dia não é 9
    expect(await screen.findByRole('alert')).toHaveTextContent(/dia 9/)
    const ao = screen.getAllByLabelText('Ao dia')[1]
    await u.clear(ao); await u.type(ao, '9')
    await u.click(screen.getByRole('button', { name: 'Criar roteiro' }))
    await screen.findByText('aberto')
    const todas = await db.trips.toArray()
    expect(todas).toHaveLength(3)
    expect(todas.find((t) => t.etapas)!.destino).toBe('Milão → Veneza')
  })

  it('mostra as ligações com avião vs comboio e a recomendada', async () => {
    const pai = await guardarRoteiro({ titulo: 'It', origem: 'Lisboa', dataInicio: '2026-06-01', dataFim: '2026-06-05', flexivel: false, moeda: 'EUR', perfil: defaultProfile, regresso: false }, [{ id: 'a', cidade: 'Milão', diaInicio: 1, diaFim: 3 }, { id: 'b', cidade: 'Veneza', diaInicio: 3, diaFim: 5 }])
    const opc = (modo: 'aviao' | 'comboio', h: number, p: number) => ({ modo, disponivel: true, duracaoHoras: h, precoPorPessoa: { min: p, max: p + 10, moeda: 'EUR' }, operadores: ['Op'], vantagens: ['v'], desvantagens: ['d'] })
    const d: ConnectionsData = { pernas: [{ de: 'Milão', para: 'Veneza', opcoes: [opc('aviao', 3.5, 90), opc('comboio', 2.5, 25)], maisBarata: 'comboio', maisRapida: 'comboio', recomendada: 'comboio', porque: 'Comboio centro a centro', poupancaPorPessoa: 65 }], conselhoGeral: 'Usa o comboio' }
    const t = { ...pai, modules: { connections: { data: d, sources: [], generatedAt: '2026-01-01T00:00:00Z', model: 'm', inputsHash: hashInputs(pai) } } }
    await db.trips.put(t)
    render(<MemoryRouter><Ligacoes trip={t} /></MemoryRouter>)
    expect(screen.getByText(/Comboio centro a centro/)).toBeInTheDocument()
    expect(screen.getByText(/Poupança até/)).toBeInTheDocument()
    expect(screen.getByText('★ Recomendado')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Skyscanner/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Trainline/ })).toBeInTheDocument()
  })

  it('a visão geral lista as cidades e o estado de cada uma', async () => {
    const pai = await guardarRoteiro({ titulo: 'It', origem: 'Lisboa', dataInicio: '2026-06-01', dataFim: '2026-06-05', flexivel: false, moeda: 'EUR', perfil: defaultProfile, regresso: true }, [{ id: 'a', cidade: 'Milão', diaInicio: 1, diaFim: 3 }, { id: 'b', cidade: 'Veneza', diaInicio: 3, diaFim: 5 }])
    render(<MemoryRouter><Roteiro trip={pai} /></MemoryRouter>)
    expect(await screen.findByText('1. Milão')).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('0/8 módulos')).toHaveLength(2))
    expect(screen.getAllByText(/Veneza → Lisboa/).length).toBeGreaterThan(0)
  })
})

describe('TripLayout com roteiro', () => {
  it('o roteiro mostra o separador de ligações; a cidade mostra a barra do roteiro e não se apaga sozinha', async () => {
    const { default: TripLayout } = await import('./trip/TripLayout')
    const pai = await guardarRoteiro({ titulo: 'It', origem: 'Lisboa', dataInicio: '2026-06-01', dataFim: '2026-06-05', flexivel: false, moeda: 'EUR', perfil: defaultProfile, regresso: false }, [{ id: 'a', cidade: 'Milão', diaInicio: 1, diaFim: 3 }, { id: 'b', cidade: 'Veneza', diaInicio: 3, diaFim: 5 }])
    const v = (id: string) => render(<MemoryRouter initialEntries={[`/viagem/${id}`]}><Routes><Route path="viagem/:id/*" element={<TripLayout />} /></Routes></MemoryRouter>)
    const a = v(pai.id)
    expect(await screen.findByRole('heading', { name: 'Roteiro' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Gerar roteiro completo/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mais opções/ })).toBeInTheDocument()
    a.unmount()
    v(pai.etapas![0].tripId)
    expect(await screen.findByRole('navigation', { name: 'Cidades do roteiro' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Veneza' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mais opções/ })).not.toBeInTheDocument()
  })
})

describe('plano final do roteiro', () => {
  it('junta ligações e escolhas das cidades; repetir só acrescenta o novo', async () => {
    const { concluirRoteiro } = await import('@/lib/planoFinal')
    const pai = await guardarRoteiro({ titulo: 'It', origem: 'Lisboa', dataInicio: '2026-06-01', dataFim: '2026-06-05', flexivel: false, moeda: 'EUR', perfil: defaultProfile, regresso: true }, [{ id: 'a', cidade: 'Milão', diaInicio: 1, diaFim: 3 }, { id: 'b', cidade: 'Veneza', diaInicio: 3, diaFim: 5 }])
    const [m, v] = pai.etapas!
    const esc = (id: string, nome: string, dia: number) => ({ id, categoria: 'atividade' as const, nome, origem: 'manual' as const, preco: 10, moeda: 'EUR', unidade: 'grupo' as const, quantidade: 1, dia, reservado: false, criadaEm: 'x' })
    await db.trips.update(m.tripId, { escolhas: [esc('1', 'Duomo', 2)] })
    await db.trips.update(v.tripId, { escolhas: [esc('2', 'São Marcos', 2)] })
    await concluirRoteiro(pai.id)
    let g = (await db.trips.get(pai.id))!
    expect(g.planoFinal!.itens.map((i) => `${i.data} ${i.cidade}: ${i.titulo}`)).toEqual([
      '2026-06-01 Lisboa → Milão: Lisboa → Milão', '2026-06-03 Milão → Veneza: Milão → Veneza', '2026-06-05 Veneza → Lisboa: Veneza → Lisboa',
      '2026-06-02 Milão: Duomo', '2026-06-04 Veneza: São Marcos'])
    await db.trips.update(m.tripId, { escolhas: [esc('1', 'Duomo', 2), esc('3', 'Scala', 2)] })
    await concluirRoteiro(pai.id); await concluirRoteiro(pai.id)
    g = (await db.trips.get(pai.id))!
    expect(g.planoFinal!.itens).toHaveLength(6)
  })
})
