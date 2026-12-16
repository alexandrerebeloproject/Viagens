import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import ModuleRunner from './ModuleRunner'
import PriceTag, { formatMoneyRange } from './PriceTag'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { LLMError } from '@/lib/llm/errors'
import type { LLMProvider } from '@/lib/llm/provider'
import type { ModuleDef } from '@/lib/llm/runModule'
import { useSettings } from '@/store/settingsStore'
import type { Trip } from '@/lib/types'

let provider: LLMProvider
vi.mock('@/lib/llm', () => ({ createProvider: () => provider }))

const def: ModuleDef<{ titulo: string }> = { key: 'overview', schema: z.object({ titulo: z.string() }), prompt: () => 'x' }

async function setup(trip: Trip, apiKey = 'k') {
  await db.trips.clear()
  await saveTrip(trip)
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey } })
  const view = () => <MemoryRouter><ModuleRunner trip={trip} def={def} title="Teste">{(d) => <p>Resultado: {d.titulo}</p>}</ModuleRunner></MemoryRouter>
  return render(view())
}

beforeEach(() => {
  provider = {
    research: vi.fn().mockResolvedValue({ text: 'bruto', sources: [{ title: 'Fonte A', url: 'https://a.example' }] }),
    structure: vi.fn().mockResolvedValue({ titulo: 'Roma' }),
    chat: async function* () { /* vazio */ },
  }
})

describe('ModuleRunner', () => {
  it('sem chave mostra aviso e desativa o botão', async () => {
    await setup(createTripObject({ origem: 'A', destino: 'B', perfil: defaultProfile }), '')
    expect(screen.getByRole('button', { name: /Gerar/ })).toBeDisabled()
    expect(screen.getByRole('link', { name: /Definições/ })).toBeInTheDocument()
  })

  it('gera, guarda e mostra resultado e fontes', async () => {
    const trip = createTripObject({ origem: 'A', destino: 'B', perfil: defaultProfile })
    const { rerender } = await setup(trip)
    await userEvent.click(screen.getByRole('button', { name: /Gerar/ }))
    await waitFor(async () => expect((await db.trips.get(trip.id))?.modules.overview?.data).toEqual({ titulo: 'Roma' }))
    const saved = (await db.trips.get(trip.id))!
    rerender(<MemoryRouter><ModuleRunner trip={saved} def={def} title="Teste">{(d) => <p>Resultado: {d.titulo}</p>}</ModuleRunner></MemoryRouter>)
    expect(screen.getByText('Resultado: Roma')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Fonte A/ })).toHaveAttribute('href', 'https://a.example')
  })

  it('mostra erro com texto recolhido e botão de tentar de novo', async () => {
    provider.structure = vi.fn().mockRejectedValue(new LLMError('invalid', 'x', 'texto recolhido'))
    await setup(createTripObject({ origem: 'A', destino: 'B', perfil: defaultProfile }))
    await userEvent.click(screen.getByRole('button', { name: /Gerar/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/dados válidos/)
    expect(screen.getByText(/não se perdeu/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar de novo/ })).toBeInTheDocument()
  })

  it('avisa quando os dados da viagem mudaram depois de gerar', async () => {
    const trip = createTripObject({ origem: 'A', destino: 'B', perfil: defaultProfile })
    const withResult: Trip = { ...trip, destino: 'C', modules: { overview: { data: { titulo: 'X' }, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: 'antigo' } } }
    await setup(withResult)
    expect(screen.getByText(/dados da viagem mudaram/)).toBeInTheDocument()
  })
})

describe('PriceTag', () => {
  it('formata intervalos', () => {
    expect(formatMoneyRange({ min: 50, max: 80, moeda: 'EUR' })).toMatch(/50.*–.*80/)
    expect(formatMoneyRange({ min: 50, max: 50, moeda: 'EUR' })).not.toMatch(/–/)
  })
  it('indica que é estimativa', () => {
    render(<PriceTag money={{ min: 10, max: 20, moeda: 'EUR' }} />)
    expect(screen.getByText(/estimativa/)).toBeInTheDocument()
  })
})
