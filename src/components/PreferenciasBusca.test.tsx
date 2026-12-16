import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import PreferenciasBusca from './PreferenciasBusca'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import { blocoPreferencias } from '@/lib/preferencias'
import { hotelsPrompt } from '@/lib/prompts/hotels'
import { overviewPrompt } from '@/lib/prompts/overview'

const trip = createTripObject({ origem: 'A', destino: 'Roma', perfil: defaultProfile })
beforeEach(async () => { await db.trips.clear(); await saveTrip(trip) })

describe('preferências de pesquisa', () => {
  it('guarda escolhas e preferências próprias', async () => {
    render(<PreferenciasBusca trip={trip} pagina="hoteis" />)
    await userEvent.click(screen.getByRole('button', { name: 'Perto do aeroporto' }))
    await userEvent.type(screen.getByLabelText('Outra preferência'), 'perto da Sé{Enter}')
    await waitFor(async () => expect((await db.trips.get(trip.id))?.preferenciasBusca?.hoteis?.escolhas).toEqual(['Perto do aeroporto', 'perto da Sé']))
  })
  it('entram no prompt só da página certa e mudam o hash (dados desatualizados)', () => {
    const t = { ...trip, preferenciasBusca: { hoteis: { escolhas: ['Perto do aeroporto'], nota: 'a pé' } } }
    expect(hotelsPrompt(t)).toContain('Perto do aeroporto; a pé')
    expect(overviewPrompt(t)).not.toContain('Preferências de pesquisa')
    expect(blocoPreferencias(trip, 'hoteis')).toBe('')
    expect(hashInputs(t)).not.toBe(hashInputs(trip))
  })
})
