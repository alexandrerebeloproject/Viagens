import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import GenerationBar from '@/components/GenerationBar'
import ModuleRunner from '@/components/ModuleRunner'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { ModuleDef } from '@/lib/llm/runModule'
import { estadoDosModulos } from '@/lib/summary'
import { useGeneration } from '@/store/generationStore'
import { useSettings } from '@/store/settingsStore'
import Summary from './Summary'

const run = vi.hoisted(() => ({ fn: vi.fn() }))
vi.mock('@/lib/llm/runModule', () => ({ runModule: run.fn }))
vi.mock('@/lib/llm', () => ({ createProvider: () => ({}) }))
vi.mock('@/components/Forecast', () => ({ default: () => <p>previsão</p> }))

const def: ModuleDef<{ t: string }> = { key: 'overview', schema: z.object({ t: z.string() }), prompt: () => 'x' }
const trip = createTripObject({ origem: 'A', destino: 'Roma', perfil: defaultProfile })
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)
const res = (t = trip) => ({ data: { t: 'ok' }, sources: [], generatedAt: '2026-01-01T00:00:00Z', model: 'm', inputsHash: hashInputs(t) })

beforeEach(async () => {
  await db.trips.clear()
  await saveTrip(trip)
  useGeneration.setState({ modulos: {}, planos: {} })
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
  run.fn.mockReset()
})

describe('geração persistente', () => {
  it('«A gerar» continua visível ao desmontar e voltar a montar a aba', async () => {
    let fim!: (v: unknown) => void
    run.fn.mockImplementation((_d, _t, _p, o: { onProgress: (m: string) => void }) => { o.onProgress('a pesquisar'); return new Promise((r) => { fim = r }) })
    const a = wrap(<ModuleRunner trip={trip} def={def} title="X">{() => <p>res</p>}</ModuleRunner>)
    await userEvent.click(screen.getByRole('button', { name: /Gerar/ }))
    expect(await screen.findByText('a pesquisar')).toBeInTheDocument()
    a.unmount()
    wrap(<ModuleRunner trip={trip} def={def} title="X">{() => <p>res</p>}</ModuleRunner>)
    expect(screen.getByText('a pesquisar')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cancelar/ })).toBeInTheDocument()
    fim(res())
    await waitFor(async () => expect((await db.trips.get(trip.id))?.modules.overview).toBeTruthy())
    await waitFor(() => expect(screen.queryByText('a pesquisar')).not.toBeInTheDocument())
  })

  it('a faixa global mostra o módulo a gerar', async () => {
    run.fn.mockImplementation(() => new Promise(() => {}))
    void useGeneration.getState().gerarModulo(trip, def)
    wrap(<GenerationBar trip={trip} />)
    expect(await screen.findByRole('status', { name: 'Geração em curso' })).toHaveTextContent(/A gerar Planeador/)
  })
})

describe('Resumo e «Gerar tudo»', () => {
  it('mostra o estado dos módulos e gera tudo a partir do Resumo', async () => {
    run.fn.mockImplementation(async (d: { key: string }) => ({ ...res(), data: {}, key: d.key }))
    wrap(<Summary trip={trip} pausaMs={0} />)
    expect(screen.getByText('0/8 gerados')).toBeInTheDocument()
    expect(screen.getAllByText(/· Por gerar/)).toHaveLength(8)
    await userEvent.click(screen.getByRole('button', { name: /Gerar tudo/ }))
    await waitFor(() => expect(run.fn).toHaveBeenCalledTimes(8))
    expect(run.fn.mock.calls.map((c) => c[0].key)).toEqual(['overview', 'hotels', 'transport', 'experiences', 'itinerary', 'budget', 'concierge', 'brain'])
    await waitFor(async () => expect(Object.keys((await db.trips.get(trip.id))!.modules)).toHaveLength(8))
  })

  it('sem chave o botão fica desativado', () => {
    useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: '' } })
    wrap(<Summary trip={trip} />)
    expect(within(document.body).getByRole('button', { name: /Gerar tudo/ })).toBeDisabled()
  })

  it('estadoDosModulos distingue gerado, desatualizado e por gerar', () => {
    const t = { ...trip, modules: { overview: res(), hotels: { ...res(), inputsHash: 'velho' } } }
    const e = Object.fromEntries(estadoDosModulos(t).map((l) => [l.key, l.estado]))
    expect(e).toMatchObject({ overview: 'gerado', hotels: 'desatualizado', transport: 'por_gerar' })
  })
})
