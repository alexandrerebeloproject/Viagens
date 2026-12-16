import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Budget from './Budget'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { BudgetData } from '@/lib/schemas/budget'
import type { Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { budgetRoma } from '@/test/fixtures/roma'

vi.mock('@/components/Lazy', () => ({ Map: () => null, ClimateChart: () => null, BudgetChart: () => <div data-testid="chart" /> }))
const dl = vi.hoisted(() => ({ blob: vi.fn(), text: vi.fn() }))
vi.mock('@/lib/download', () => ({ downloadBlob: dl.blob, downloadText: dl.text }))

const mk = (orcamentoTotal?: number): Trip => {
  const t = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-05', orcamentoTotal })
  return { ...t, modules: { budget: { data: budgetRoma, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } } }
}
const wrap = (t: Trip) => render(<MemoryRouter><Budget trip={t} /></MemoryRouter>)
const norm = (s: string | null) => (s ?? '').replace(/\s/g, ' ')

beforeEach(async () => {
  await db.trips.clear()
  dl.blob.mockClear(); dl.text.mockClear()
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
})

describe('Orçamento', () => {
  it('mostra totais por cenário e compara com o orçamento (excedido + sugestões de corte)', () => {
    wrap(mk(1500))
    expect(norm(screen.getByTestId('total-economico').textContent)).toBe('825 €')
    expect(norm(screen.getByTestId('total-intermedio').textContent)).toBe('1716 €')
    expect(screen.getByRole('alert')).toHaveTextContent(/Excede o orçamento em 216/)
    expect(screen.getByText(/Dentro do orçamento/)).toBeInTheDocument()
    expect(screen.getByText('Sugestões para reduzir custos')).toBeInTheDocument()
    expect(screen.getByTestId('chart')).toBeInTheDocument()
  })

  it('sem orçamento definido não alerta nem sugere cortes', () => {
    wrap(mk())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText('Sugestões para reduzir custos')).toBeNull()
  })

  it('editar um valor recalcula os totais e guarda na base de dados', async () => {
    const t = mk(1500)
    await saveTrip(t)
    wrap(t)
    const u = userEvent.setup()
    const campo = screen.getByLabelText('Hotéis — Económico')
    await u.clear(campo)
    await u.type(campo, '370')
    await u.tab()
    await waitFor(async () => {
      const guardado = (await db.trips.get(t.id))!.modules.budget!.data as BudgetData
      expect(guardado.categorias.find((c) => c.categoria === 'hoteis')!.economico.valor).toBe(370)
    })
  })

  it('exporta CSV, e Excel/PDF por ficheiros binários', async () => {
    wrap(mk(1500))
    const u = userEvent.setup()
    await u.click(screen.getByRole('button', { name: 'CSV' }))
    expect(dl.text).toHaveBeenCalledOnce()
    expect(dl.text.mock.calls[0][1]).toBe('Roma-orcamento.csv')
    await u.click(screen.getByRole('button', { name: 'Excel (.xlsx)' }))
    await waitFor(() => expect(dl.blob).toHaveBeenCalledTimes(1))
    expect(dl.blob.mock.calls[0][1]).toBe('Roma-orcamento.xlsx')
    await u.click(screen.getByRole('button', { name: 'PDF' }))
    await waitFor(() => expect(dl.blob).toHaveBeenCalledTimes(2))
    expect(dl.blob.mock.calls[1][1]).toBe('Roma-orcamento.pdf')
  })
})
