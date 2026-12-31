import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createTripObject, db, defaultProfile } from '@/lib/db'
import Ficheiros from './Ficheiros'

describe('Ficheiros', () => {
  it('anexar um ficheiro conta como alteração da viagem (para a cópia de segurança)', async () => {
    const t = { ...createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile }), updatedAt: '2020-01-01T00:00:00.000Z' }
    await db.trips.put(t)
    render(<Ficheiros tripId={t.id} />)
    await userEvent.upload(screen.getByLabelText('Anexar ficheiros'), new File(['x'], 'bilhete.pdf', { type: 'application/pdf' }))
    await waitFor(async () => expect((await db.trips.get(t.id))!.updatedAt > t.updatedAt).toBe(true))
  })
})
