import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLiveQuery } from 'dexie-react-hooks'
import { describe, expect, it } from 'vitest'
import { createTripObject, db, defaultProfile } from '@/lib/db'
import PrecosPorSite, { TabelaPrecos } from './PrecosPorSite'

function Pagina({ id }: { id: string }) {
  const trip = useLiveQuery(() => db.trips.get(id), [id])
  if (!trip) return null
  return <><PrecosPorSite trip={trip} nome="Hotel Artemide" moeda="EUR" /><TabelaPrecos trip={trip} moeda="EUR" /></>
}

describe('PrecosPorSite', () => {
  it('compara um preço por noite com um total da estadia e assinala o mais barato', async () => {
    const t = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2 }, dataInicio: '2027-05-01', dataFim: '2027-05-05' })
    await db.trips.put(t)
    render(<Pagina id={t.id} />)
    await userEvent.type(await screen.findByLabelText('Preço de Hotel Artemide em Booking.com'), '160{Enter}')
    await userEvent.click(screen.getByRole('button', { name: /Total \(4 noite/ }))
    await userEvent.type(screen.getByLabelText('Preço de Hotel Artemide em Trivago'), '568{Enter}')
    expect(await screen.findByText(/Poupas/)).toHaveTextContent(/Mais barato: Trivago\. Poupas 72\s€ na estadia face a Booking\.com\./)
    const linha = within(screen.getByRole('table')).getByRole('row', { name: /Hotel Artemide/ })
    expect(linha).toHaveTextContent(/160\s€/)
    expect(linha).toHaveTextContent(/142\s€ \(mais barato\)/)
    expect((await db.trips.get(t.id))!.precosVistos!['Hotel Artemide'].valor).toBe(142)
  })
})
