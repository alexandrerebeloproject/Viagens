import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLiveQuery } from 'dexie-react-hooks'
import { describe, expect, it } from 'vitest'
import { createTripObject, db, defaultProfile } from '@/lib/db'
import type { Hotel } from '@/lib/schemas/hotels'
import ProcurarHotel, { hotelNaLista } from './ProcurarHotel'

function Vivo({ id, hoteis }: { id: string; hoteis?: Hotel[] }) {
  const t = useLiveQuery(() => db.trips.get(id), [id])
  return t ? <ProcurarHotel trip={t} hoteis={hoteis} /> : null
}

const roma = () => createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, dataInicio: '2027-05-01', dataFim: '2027-05-04' })

describe('ProcurarHotel', () => {
  it('procura um hotel à mão, mostra os sites e adiciona-o às escolhas', async () => {
    const t = roma()
    await db.trips.put(t)
    render(<Vivo id={t.id} />)
    await userEvent.type(await screen.findByLabelText('Nome do hotel'), 'Hotel Artemide')
    expect(screen.getByRole('link', { name: /Booking.com/ }).getAttribute('href')).toContain('ss=Hotel+Artemide%2C+Roma')
    expect(screen.getByRole('link', { name: /Trivago/ })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Preço por noite/), '120')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar às minhas escolhas' }))
    expect(await screen.findByText(/adicionado às tuas escolhas/)).toBeInTheDocument()
    const e = (await db.trips.get(t.id))?.escolhas ?? []
    expect(e).toHaveLength(1)
    expect(e[0]).toMatchObject({ nome: 'Hotel Artemide', categoria: 'hotel', origem: 'manual', preco: 120, unidade: 'noite', precoAjustado: true })
    await userEvent.type(screen.getByLabelText('Nome do hotel'), 'hotel artemide')
    expect(screen.getByText(/já está nas tuas escolhas/)).toBeInTheDocument()
  })

  it('reconhece um hotel que já está na lista da app', () => {
    const h = { nome: 'Hotel Raphael', precoMedioNoite: { min: 100, max: 200, moeda: 'EUR' } } as Hotel
    expect(hotelNaLista([h], 'raphael')?.nome).toBe('Hotel Raphael')
    expect(hotelNaLista([h], 'Ritz')).toBeUndefined()
  })
})
