import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import Landing from './Landing'
import { nomesDaRota } from '@/lib/pontosRota'

const Destino = () => { const s = useLocation().state as { destino?: string; adultos?: number }; return <p>nova: {s.destino} / {s.adultos}</p> }

describe('landing', () => {
  it('a pesquisa leva ao formulário de nova viagem já preenchido', async () => {
    render(<MemoryRouter><Routes><Route path="/" element={<Landing />} /><Route path="/nova" element={<Destino />} /></Routes></MemoryRouter>)
    await userEvent.type(screen.getByPlaceholderText('Roma, Itália'), 'Milão')
    await userEvent.selectOptions(screen.getByRole('combobox'), '3')
    await userEvent.click(screen.getByRole('button', { name: /Planear viagem/ }))
    expect(await screen.findByText('nova: Milão / 3')).toBeInTheDocument()
  })
  it('a rota de um roteiro passa por todas as cidades e volta', () => {
    expect(nomesDaRota({ origem: 'Lisboa', destino: 'x', regresso: true, etapas: [{ id: '1', cidade: 'Milão', diaInicio: 1, diaFim: 3, tripId: 'a' }, { id: '2', cidade: 'Como', diaInicio: 3, diaFim: 5, tripId: 'b' }] })).toEqual(['Lisboa', 'Milão', 'Como', 'Lisboa'])
    expect(nomesDaRota({ origem: 'Lisboa', destino: 'Roma, Itália' })).toEqual(['Lisboa', 'Roma'])
  })
})
