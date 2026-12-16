import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Compare from './Compare'
import { db } from '@/lib/db'
import { CompareSchema } from '@/lib/schemas/compare'
import { useSettings } from '@/store/settingsStore'
import { compareFixture } from '@/test/fixtures/compare'

vi.mock('@/components/Lazy', () => ({ CompareRadar: () => <div data-testid="radar" /> }))
vi.mock('@/lib/apis/nominatim', () => ({ geocode: vi.fn().mockResolvedValue({ lat: 41.9, lon: 12.5, nome: 'x' }) }))
vi.mock('@/lib/apis/openMeteo', () => ({ getMonthlyClimate: vi.fn().mockResolvedValue([{ mes: new Date().getMonth() + 1, tMax: 24, tMin: 14, chuvaMm: 50, diasChuva: 6 }]) }))
const prov = vi.hoisted(() => ({ research: vi.fn(), structure: vi.fn() }))
vi.mock('@/lib/llm', () => ({ createProvider: () => prov }))

const renderPage = () => render(
  <MemoryRouter initialEntries={['/comparar']}>
    <Routes><Route path="/comparar" element={<Compare />} /><Route path="/viagem/:id" element={<p>Página da viagem</p>} /></Routes>
  </MemoryRouter>,
)

beforeEach(async () => {
  await db.cache.clear(); await db.trips.clear()
  prov.research.mockReset().mockResolvedValue({ text: 'texto', sources: [{ title: "Fonte", url: 'https://x.pt' }] })
  prov.structure.mockReset().mockResolvedValue(compareFixture)
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
})

describe('Comparar destinos', () => {
  it('o esquema aceita a fixture', () => { expect(CompareSchema.safeParse(compareFixture).success).toBe(true) })

  it('exige 2 destinos e a origem', async () => {
    renderPage()
    await userEvent.setup().click(screen.getByRole('button', { name: /Comparar/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/pelo menos 2/)
  })

  it('compara, mostra heatmap, rankings e clima real, guarda e cria viagem', async () => {
    const u = userEvent.setup(); renderPage()
    await u.type(screen.getByLabelText('Destino 1'), 'Roma')
    await u.type(screen.getByLabelText('Destino 2'), 'Lisboa')
    await u.type(screen.getByLabelText('Origem *'), 'Porto')
    await u.click(screen.getByRole('button', { name: /Comparar/ }))
    await screen.findByText('Heatmap por critério')
    expect(screen.getAllByText(/14–24 °C/).length).toBe(2)
    expect(screen.getByTestId('radar')).toBeInTheDocument()
    expect(screen.getByText(/Ranking ponderado/)).toBeInTheDocument()
    expect(prov.research.mock.calls[0][0]).toContain('Roma | Lisboa')
    await waitFor(async () => expect(await db.cache.get('compare:last')).toBeTruthy())

    await u.click(screen.getByRole('button', { name: 'Planear viagem para Lisboa' }))
    await screen.findByText('Página da viagem')
    const [t] = await db.trips.toArray()
    expect(t.destino).toBe('Lisboa'); expect(t.origem).toBe('Porto')
  })

  it('recarrega a última comparação guardada', async () => {
    const u = userEvent.setup(); const r1 = renderPage()
    await u.type(screen.getByLabelText('Destino 1'), 'Roma'); await u.type(screen.getByLabelText('Destino 2'), 'Lisboa'); await u.type(screen.getByLabelText('Origem *'), 'Porto')
    await u.click(screen.getByRole('button', { name: /Comparar/ })); await screen.findByText('Heatmap por critério')
    await waitFor(async () => expect(await db.cache.get('compare:last')).toBeTruthy())
    r1.unmount(); renderPage()
    await screen.findByText('Heatmap por critério')
  })
})
