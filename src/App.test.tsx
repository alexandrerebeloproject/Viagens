import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HashRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'
import { db } from './lib/db'

describe('App', () => {
  it('cria uma viagem e mostra-a na lista após recarregar', async () => {
    await db.trips.clear()
    window.location.hash = '#/nova'
    render(<HashRouter><App /></HashRouter>)
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/Destino/), 'Roma')
    await user.type(screen.getByLabelText(/Origem/), 'Lisboa')
    await user.click(screen.getByRole('button', { name: 'Criar viagem' }))
    expect(await screen.findByRole('heading', { name: 'Viagem a Roma' })).toBeInTheDocument()
    expect(await db.trips.count()).toBe(1)
  })
})
