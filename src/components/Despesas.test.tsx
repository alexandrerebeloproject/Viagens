import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLiveQuery } from 'dexie-react-hooks'
import { describe, expect, it } from 'vitest'
import { createTripObject, db, defaultProfile } from '@/lib/db'
import Despesas from './Despesas'

function Vivo({ id }: { id: string }) {
  const t = useLiveQuery(() => db.trips.get(id), [id])
  return t ? <Despesas trip={t} /> : null
}

describe('Despesas', () => {
  it('regista uma despesa e compara com o orçamento', async () => {
    const t = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, orcamentoTotal: 200 })
    await db.trips.put(t)
    render(<Vivo id={t.id} />)
    await userEvent.type(await screen.findByLabelText('Descrição da despesa'), 'Jantar')
    await userEvent.type(screen.getByLabelText('Valor'), '50')
    await userEvent.click(screen.getByRole('button', { name: /Registar/ }))
    expect(await screen.findByText('Jantar')).toBeInTheDocument()
    expect(screen.getByText(/25% de/)).toBeInTheDocument()
    expect((await db.trips.get(t.id))?.despesas).toHaveLength(1)
  })
})
