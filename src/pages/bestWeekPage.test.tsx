import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BestWeek from './BestWeek'
import { db } from '@/lib/db'
import { BestWeekSchema } from '@/lib/schemas/bestWeek'
import { useSettings } from '@/store/settingsStore'
import { bestWeekFixture } from '@/test/fixtures/bestWeek'

const prov = vi.hoisted(() => ({ research: vi.fn(), structure: vi.fn() }))
vi.mock('@/lib/llm', () => ({ createProvider: () => prov }))

const renderPage = () => render(
  <MemoryRouter initialEntries={['/melhor-semana']}>
    <Routes><Route path="/melhor-semana" element={<BestWeek />} /><Route path="/viagem/:id" element={<p>Página da viagem</p>} /></Routes>
  </MemoryRouter>,
)

async function preencher() {
  const u = userEvent.setup()
  await u.type(screen.getByLabelText('Destino *'), 'Roma')
  await u.type(screen.getByLabelText('Origem *'), 'Porto')
  fireEvent.change(screen.getByLabelText('Posso partir a partir de'), { target: { value: '2027-05-01' } })
  fireEvent.change(screen.getByLabelText('Tenho de estar de volta até'), { target: { value: '2027-05-28' } })
  await u.selectOptions(screen.getByLabelText(/Comparar datas de partida/), '7')
  return u
}

beforeEach(async () => {
  await db.cache.clear(); await db.trips.clear()
  prov.research.mockReset().mockResolvedValue({ text: 'texto', sources: [] })
  prov.structure.mockReset().mockResolvedValue(bestWeekFixture)
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
})

describe('Melhor semana', () => {
  it('o esquema aceita a fixture', () => { expect(BestWeekSchema.safeParse(bestWeekFixture).success).toBe(true) })

  it('valida a janela', async () => {
    const u = userEvent.setup(); renderPage()
    await u.type(screen.getByLabelText('Destino *'), 'Roma'); await u.type(screen.getByLabelText('Origem *'), 'Porto')
    await u.click(screen.getByRole('button', { name: /Encontrar/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/primeiro e o último dia/)
  })

  it('pede as datas candidatas, mostra o top 3 ordenado e cria a viagem com as datas', async () => {
    renderPage(); const u = await preencher()
    await u.click(screen.getByRole('button', { name: /Encontrar/ }))
    await screen.findByText('As 3 melhores opções')
    expect(prov.research.mock.calls[0][0]).toContain('2027-05-01, 2027-05-08, 2027-05-15, 2027-05-22')
    const botoes = screen.getAllByRole('button', { name: 'Planear esta semana' })
    expect(botoes).toHaveLength(3)
    expect(screen.getAllByRole('link', { name: 'Skyscanner' })[0]).toHaveAttribute('href', expect.stringContaining('skyscanner'))
    await waitFor(async () => expect(await db.cache.get('bestweek:last')).toBeTruthy())
    await u.click(botoes[0])
    await screen.findByText('Página da viagem')
    const [t] = await db.trips.toArray()
    expect(t).toMatchObject({ destino: 'Roma', origem: 'Porto', dataInicio: '2027-05-08', dataFim: '2027-05-14' })
  })

  it('avisa quando o modelo não estima todas as datas', async () => {
    prov.structure.mockResolvedValue({ ...bestWeekFixture, janelas: bestWeekFixture.janelas.slice(0, 3) })
    renderPage(); const u = await preencher()
    await u.click(screen.getByRole('button', { name: /Encontrar/ }))
    await screen.findByText(/não estimou 1 data/)
  })
})
