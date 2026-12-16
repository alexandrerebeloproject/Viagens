import * as React from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Choices from './Choices'
import Hotels from './Hotels'
import Itinerary from './Itinerary'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { ModuleKey, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { hotelsRoma, itineraryRoma } from '@/test/fixtures/roma'

vi.mock('@/components/Lazy', () => ({ Map: () => null, ClimateChart: () => null, BudgetChart: () => null }))
vi.mock('@/lib/apis/osrm', () => ({ route: vi.fn().mockResolvedValue({ minutos: 9, km: 0.7, estimado: false }) }))

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-04' })
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({ ...t, modules: { ...t.modules, [key]: { data, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } } })

/** Mostra a viagem a partir da BD, como a app (o TripLayout usa useLiveQuery). */
function Live({ id, children }: { id: string; children: (t: Trip) => React.ReactElement }) {
  const [t, setT] = React.useState<Trip | undefined>()
  React.useEffect(() => { const i = setInterval(() => void db.trips.get(id).then((x) => x && setT(x)), 30); return () => clearInterval(i) }, [id])
  return <MemoryRouter>{t ? children(t) : null}</MemoryRouter>
}

beforeEach(async () => {
  await db.trips.clear()
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
})

describe('Minhas escolhas', () => {
  it('marcar «Escolher» num hotel leva-o para Minhas escolhas, com total e «Já reservado»', async () => {
    const t = mod(base, 'hotels', hotelsRoma); await saveTrip(t)
    const u = userEvent.setup()
    const { unmount } = render(<Live id={t.id}>{(x) => <Hotels trip={x} />}</Live>)
    await u.click(await screen.findByLabelText('Escolher Hotel Barato'))
    await waitFor(async () => expect((await db.trips.get(t.id))!.escolhas).toHaveLength(1))
    expect((await db.trips.get(t.id))!.escolhas![0]).toMatchObject({ nome: 'Hotel Barato', categoria: 'hotel', preco: 70, quantidade: 3, unidade: 'noite', reservado: false })
    unmount()

    render(<Live id={t.id}>{(x) => <Choices trip={x} />}</Live>)
    expect(await screen.findByTestId('total-Hotel Barato')).toHaveTextContent(/210/)
    await u.click(screen.getByLabelText('Já reservado: Hotel Barato'))
    await waitFor(async () => expect((await db.trips.get(t.id))!.escolhas![0].reservado).toBe(true))
    await screen.findByText('1 de 1 tratadas')
  })

  it('editar o preço atualiza o total e marca-o como ajustado; remover tira da lista', async () => {
    const t = mod(base, 'hotels', hotelsRoma); await saveTrip(t)
    const u = userEvent.setup()
    const r = render(<Live id={t.id}>{(x) => <Hotels trip={x} />}</Live>)
    await u.click(await screen.findByLabelText('Escolher Hotel Barato')); r.unmount()
    render(<Live id={t.id}>{(x) => <Choices trip={x} />}</Live>)
    const campo = await screen.findByLabelText('Preço de Hotel Barato')
    await u.clear(campo); await u.type(campo, '100'); await u.tab()
    await waitFor(async () => expect((await db.trips.get(t.id))!.escolhas![0]).toMatchObject({ preco: 100, precoAjustado: true }))
    await waitFor(() => expect(screen.getByTestId('total-Hotel Barato')).toHaveTextContent(/300/))
    await u.click(screen.getByLabelText('Remover Hotel Barato das escolhas'))
    await screen.findByText(/Ainda não escolheste nada/)
  })

  it('adicionar à mão uma atração que a app não sugeriu: fica nas escolhas e entra no itinerário', async () => {
    const t = mod(base, 'itinerary', itineraryRoma); await saveTrip(t)
    const u = userEvent.setup()
    render(<Live id={t.id}>{(x) => <Choices trip={x} />}</Live>)
    await u.click(await screen.findByRole('button', { name: /Adicionar opção minha/ }))
    const form = screen.getByRole('form', { name: 'Adicionar opção' })
    await u.type(within(form).getByLabelText(/Nome/), "Castelo de Sant'Angelo")
    await u.type(within(form).getByLabelText(/Preço \(EUR\)/), '15')
    await u.selectOptions(within(form).getByLabelText(/Dia da viagem/), '1')
    await u.click(within(form).getByRole('button', { name: 'Adicionar às minhas escolhas' }))
    await screen.findByText(/adicionada às tuas escolhas e ao dia 1 do itinerário/)
    const guardada = await db.trips.get(t.id)
    expect(guardada!.escolhas![0]).toMatchObject({ nome: "Castelo de Sant'Angelo", origem: 'manual', preco: 15, unidade: 'pessoa', dia: 1 })
    const it = guardada!.modules.itinerary!.data as ItineraryData
    expect(it.dias[0].blocos.some((b) => b.atividade === "Castelo de Sant'Angelo")).toBe(true)
    expect(await screen.findByTestId("total-Castelo de Sant'Angelo")).toHaveTextContent(/30/)
  })

  it('rejeita nome vazio e preço inválido', async () => {
    await saveTrip(base)
    const u = userEvent.setup()
    render(<Live id={base.id}>{(x) => <Choices trip={x} />}</Live>)
    await u.click(await screen.findByRole('button', { name: /Adicionar opção minha/ }))
    const form = screen.getByRole('form', { name: 'Adicionar opção' })
    await u.click(within(form).getByRole('button', { name: 'Adicionar às minhas escolhas' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Indica o nome/)
    await u.type(within(form).getByLabelText(/Nome/), 'X'); await u.type(within(form).getByLabelText(/Preço/), 'abc')
    await u.click(within(form).getByRole('button', { name: 'Adicionar às minhas escolhas' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/preço tem de ser um número/)
  })

  it('no itinerário, «Escolher todas as atividades do dia» marca e desmarca o dia inteiro', async () => {
    const t = mod(base, 'itinerary', itineraryRoma); await saveTrip(t)
    const u = userEvent.setup()
    render(<Live id={t.id}>{(x) => <Itinerary trip={x} />}</Live>)
    await u.click(await screen.findByRole('button', { name: 'Escolher todas as atividades do dia' }))
    const n = itineraryRoma.dias[0].blocos.length
    await waitFor(async () => expect((await db.trips.get(t.id))!.escolhas).toHaveLength(n))
    await u.click(await screen.findByRole('button', { name: /Tirar todas as atividades do dia/ }))
    await waitFor(async () => expect((await db.trips.get(t.id))!.escolhas).toHaveLength(0))
  })
})
