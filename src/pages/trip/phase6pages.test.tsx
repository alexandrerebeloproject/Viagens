import * as React from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Concierge from './Concierge'
import Dashboard from './Dashboard'
import Plan, { diaDeHoje } from './Plan'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { ModuleKey, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { budgetRoma, conciergeRoma, hotelsRoma, itineraryRoma, overviewRoma } from '@/test/fixtures/roma'

vi.mock('@/components/Lazy', () => ({
  Map: ({ markers }: { markers: { label: string }[] }) => <div data-testid="map">{markers.map((m) => m.label).join('|')}</div>,
  ClimateChart: () => null, BudgetChart: () => null,
  GastoDonut: () => <div data-testid="donut" />, DiasBarras: () => <div data-testid="barras" />,
}))
const run = vi.hoisted(() => ({ fn: vi.fn() }))
vi.mock('@/lib/llm/runModule', async (orig) => ({ ...(await orig<object>()), runModule: run.fn }))
vi.mock('@/lib/llm', () => ({ createProvider: () => ({}) }))
const dl = vi.hoisted(() => ({ blob: vi.fn(), text: vi.fn() }))
vi.mock('@/lib/download', () => ({ downloadBlob: dl.blob, downloadText: dl.text }))

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-02', orcamentoTotal: 1500 })
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({ ...t, modules: { ...t.modules, [key]: { data, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } } })
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)
const completa = () => ['overview', 'hotels', 'itinerary', 'budget', 'concierge'].reduce((t, k) => mod(t, k as ModuleKey, ({ overview: overviewRoma, hotels: hotelsRoma, itinerary: itineraryRoma, budget: budgetRoma, concierge: conciergeRoma } as Record<string, unknown>)[k]), base)

beforeEach(async () => {
  await db.trips.clear()
  run.fn.mockReset(); dl.blob.mockReset(); dl.text.mockReset()
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
})

describe('Dashboard', () => {
  it('mostra KPIs, gráficos, calendário e alerta de orçamento', () => {
    wrap(<Dashboard trip={completa()} />)
    expect(screen.getByText('Gasto previsto')).toBeInTheDocument()
    expect(screen.getByText(/Excede em/)).toBeInTheDocument()
    expect(screen.getByTestId('donut')).toBeInTheDocument()
    expect(screen.getByTestId('barras')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Calendário' })).toBeInTheDocument()
    expect(screen.getByText('Fórum Romano')).toBeInTheDocument()
  })
  it('sem dados mostra orientação para o Plano total', () => {
    wrap(<Dashboard trip={base} />)
    expect(screen.getByText(/Ainda não há dados/)).toBeInTheDocument()
    expect(screen.queryByTestId('donut')).toBeNull()
  })
  it('CRUD de reservas: adicionar, mudar estado e remover (persiste)', async () => {
    await saveTrip(base)
    const Live = () => { const [t, setT] = React.useState(base); React.useEffect(() => { const i = setInterval(() => void db.trips.get(base.id).then((x) => x && setT(x)), 30); return () => clearInterval(i) }, []); return <Dashboard trip={t} /> }
    wrap(<Live />)
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Descrição'), 'Hotel Scala, 3 noites')
    await u.type(screen.getByLabelText('Data'), '2026-05-01')
    await u.click(screen.getByRole('button', { name: 'Adicionar reserva' }))
    await screen.findByLabelText('Estado de Hotel Scala, 3 noites')
    expect((await db.trips.get(base.id))!.bookings[0]).toMatchObject({ descricao: 'Hotel Scala, 3 noites', estado: 'por_reservar', data: '2026-05-01' })
    await u.selectOptions(screen.getByLabelText('Estado de Hotel Scala, 3 noites'), 'pago')
    await waitFor(async () => expect((await db.trips.get(base.id))!.bookings[0].estado).toBe('pago'))
    await u.click(screen.getByLabelText('Remover reserva Hotel Scala, 3 noites'))
    await waitFor(async () => expect((await db.trips.get(base.id))!.bookings).toHaveLength(0))
  })
  it('checklist: marcar feito e adicionar item', async () => {
    const t = { ...base, checklist: [{ id: 'c1', categoria: 'documentos' as const, texto: 'Passaporte', feito: false }] }
    await saveTrip(t)
    wrap(<Dashboard trip={t} />)
    const u = userEvent.setup()
    await u.click(screen.getByRole('checkbox', { name: /Passaporte/ }))
    await waitFor(async () => expect((await db.trips.get(t.id))!.checklist[0].feito).toBe(true))
    await u.type(screen.getByLabelText('Novo item'), 'Carregador')
    await u.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(async () => expect((await db.trips.get(t.id))!.checklist).toHaveLength(2))
  })
  it('exporta Power BI, ZIP, PDF e calendário', async () => {
    wrap(<Dashboard trip={completa()} />)
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Calendário (.ics)' }))
    expect(dl.text.mock.calls[0][1]).toBe('Roma-calendario.ics')
    await u.click(screen.getByRole('button', { name: 'Excel para Power BI' }))
    await waitFor(() => expect(dl.blob).toHaveBeenCalledTimes(1))
    await u.click(screen.getByRole('button', { name: 'ZIP de CSV' }))
    await waitFor(() => expect(dl.blob).toHaveBeenCalledTimes(2))
    await u.click(screen.getByRole('button', { name: 'PDF completo' }))
    await waitFor(() => expect(dl.blob).toHaveBeenCalledTimes(3))
    expect(dl.blob.mock.calls.map((c) => c[1])).toEqual(['Roma-powerbi.xlsx', 'Roma-tabelas-csv.zip', 'Roma-plano-completo.pdf'])
  })
})

describe('Plano total (concierge)', () => {
  it('importa reservas, checklist e contactos sugeridos sem duplicar', async () => {
    const t = completa()
    await saveTrip(t)
    wrap(<Concierge trip={t} />)
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'Reservas sugeridas (2)' }))
    await u.click(screen.getByRole('button', { name: 'Checklist (3)' }))
    await u.click(screen.getByRole('button', { name: 'Contactos (2)' }))
    await waitFor(async () => { const g = (await db.trips.get(t.id))!; expect(g.bookings).toHaveLength(2); expect(g.checklist).toHaveLength(3); expect(g.contactos).toHaveLength(2) })
    expect(screen.getByText('Greve de transportes')).toBeInTheDocument()
    expect(screen.getByText('Atraso de voo')).toBeInTheDocument()
  })
  it('«Planear tudo» gera os 8 passos por ordem, mostra progresso e continua após uma falha', async () => {
    await saveTrip(base)
    const ordem: string[] = []
    run.fn.mockImplementation(async (def: { key: ModuleKey }) => {
      ordem.push(def.key)
      if (def.key === 'transport') throw Object.assign(new Error('Quota esgotada'), { kind: 'quota' })
      return { data: {}, sources: [], generatedAt: 'x', model: 'm', inputsHash: hashInputs(base) }
    })
    wrap(<Concierge trip={base} pausaMs={0} />)
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: /Planear tudo/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Repetir os que falharam' })).toBeInTheDocument())
    expect(ordem).toEqual(['overview', 'hotels', 'transport', 'experiences', 'itinerary', 'budget', 'concierge', 'brain'])
    expect(screen.getByText('Quota esgotada')).toBeInTheDocument()
    expect(screen.getAllByText(/· Feito/)).toHaveLength(7)
    // repetir: só o falhado
    run.fn.mockClear(); ordem.length = 0
    run.fn.mockImplementation(async (def: { key: ModuleKey }) => { ordem.push(def.key); return { data: {}, sources: [], generatedAt: 'x', model: 'm', inputsHash: hashInputs(base) } })
    await u.click(screen.getByRole('button', { name: 'Repetir os que falharam' }))
    await waitFor(() => expect(ordem).toEqual(['transport']))
  })
})

describe('Plano de viagem (consulta)', () => {
  it('sem itinerário mostra orientação', () => {
    wrap(<Plan trip={base} />)
    expect(screen.getByText(/Ainda não há itinerário/)).toBeInTheDocument()
  })
  it('mostra o dia, reservas do dia, contactos, plano B e permite mudar de dia', async () => {
    const t = { ...completa(), bookings: [{ id: 'b1', tipo: 'hotel' as const, descricao: 'Check-in Hotel Família', data: '2026-05-01', hora: '15:00', estado: 'reservado' as const }], contactos: [{ id: 'k', nome: 'Emergência', telefone: '112' }] }
    wrap(<Plan trip={t} />)
    expect(screen.getByText(/Dia 1: Roma antiga/)).toBeInTheDocument()
    expect(screen.getByText('Check-in Hotel Família', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '112' })).toHaveAttribute('href', 'tel:112')
    expect(screen.getByText('Atraso de voo')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Dia 2' }))
    expect(screen.getByText(/Dia 2: Vaticano/)).toBeInTheDocument()
    expect(screen.queryByText('Check-in Hotel Família', { exact: false })).toBeNull()
  })
  it('diaDeHoje escolhe o dia que corresponde à data (ou o primeiro)', () => {
    expect(diaDeHoje(base, itineraryRoma, '2026-05-02')).toBe(2)
    expect(diaDeHoje(base, itineraryRoma, '2026-12-01')).toBe(1)
    expect(within(document.body).queryByText('x')).toBeNull()
  })
})
