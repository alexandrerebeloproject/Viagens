import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Hotels from './Hotels'
import Overview from './Overview'
import Transport from './Transport'
import { createTripObject, defaultProfile } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { OverviewData } from '@/lib/schemas/overview'
import type { ModuleKey, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { hotelsRoma, overviewRoma, transportRoma } from '@/test/fixtures/roma'

vi.mock('@/components/Lazy', () => ({
  Map: ({ markers }: { markers: { label: string }[] }) => <div data-testid="map">{markers.map((m) => m.label).join('|')}</div>,
  ClimateChart: () => <div data-testid="clima" />,
}))

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, dataInicio: '2026-05-01', dataFim: '2026-05-05' })
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({
  ...t, modules: { ...t.modules, [key]: { data, sources: [{ title: 'Booking', url: 'https://booking.example' }], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } },
})
const ovData: OverviewData = { ...overviewRoma, extras: { destino: { lat: 41.9, lon: 12.5, nome: 'Roma' }, atracoes: [{ nome: 'Coliseu', lat: 41.89, lon: 12.49 }], clima: [{ mes: 1, tMax: 12, tMin: 4, chuvaMm: 70, diasChuva: 8 }], cambio: { de: 'EUR', para: 'USD', taxa: 1.1 }, pais: { nome: 'Itália', codigo: 'IT', capital: 'Roma', moedas: [{ codigo: 'EUR', nome: 'Euro' }], linguas: ['Italiano'], fusosHorarios: ['UTC+01:00'], indicativo: '+39' } } }
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('páginas dos módulos', () => {
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })

  it('Planeador mostra todas as secções pedidas', () => {
    wrap(<Overview trip={mod(base, 'overview', ovData)} />)
    for (const t of ['Melhor época', 'Duração recomendada', 'Orçamento estimado', 'Transporte recomendado', 'Documentação necessária', 'Atrações imperdíveis', 'Restaurantes recomendados', 'Experiências locais', 'Custos médios', 'Dicas de segurança', 'Dicas culturais', 'Erros mais frequentes dos turistas', 'Itinerário resumido', 'Clima médio por mês', 'Sobre Itália']) {
      expect(screen.getByRole('heading', { name: t })).toBeInTheDocument()
    }
    expect(screen.getByTestId('map')).toHaveTextContent('Coliseu')
    const reservar = screen.getByRole('link', { name: /reservar antes/ })
    expect(reservar).toHaveAttribute('href', expect.stringContaining('getyourguide.pt/s/?q=Coliseu%20Roma'))
    expect(reservar).toHaveAttribute('target', '_blank')
    expect(screen.getAllByRole('link', { name: 'TripAdvisor' }).some((a) => a.getAttribute('href')?.includes('q=Coliseu%20Roma'))).toBe(true)
    expect(screen.getAllByRole('link', { name: 'Civitatis' })[0]).toHaveAttribute('href', expect.stringContaining('q=Coliseu%20Roma'))
    expect(screen.getAllByRole('link', { name: 'Viator' })[0]).toHaveAttribute('href', expect.stringContaining('text=Coliseu%20Roma'))
    expect(screen.getByText(/1 EUR ≈ 1.10 USD/)).toBeInTheDocument()
    // links de reserva com datas e IATA
    expect(screen.getByRole('link', { name: /Skyscanner/ })).toHaveAttribute('href', expect.stringContaining('/lis/fco/260501/260505/'))
    expect(screen.getByRole('link', { name: /Booking.com/ })).toHaveAttribute('href', expect.stringContaining('checkin=2026-05-01'))
  })

  it('Planeador sem dados mostra o botão Gerar', () => {
    wrap(<Overview trip={base} />)
    expect(screen.getByRole('button', { name: /Gerar/ })).toBeEnabled()
  })

  it('Hotéis: ordena, filtra por preço e troca de ranking', async () => {
    const t = mod(mod(base, 'overview', ovData), 'hotels', hotelsRoma)
    wrap(<Hotels trip={t} />)
    const nomes = () => screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent?.replace(/★/g, '').trim())
    expect(nomes()[0]).toBe('Hotel Família') // por defeito: qualidade/preço
    await userEvent.selectOptions(screen.getByLabelText(/Ordenar por/), 'preco')
    expect(nomes()[0]).toBe('Hotel Família') // só muda ao aplicar
    await userEvent.click(screen.getByRole('button', { name: /Aplicar pesquisa/ }))
    expect(nomes()).toEqual(['Hotel Barato', 'Hotel Família', 'Hotel Luxo'])
    await userEvent.type(screen.getByLabelText(/Preço máximo/), '100{Enter}')
    expect(nomes()).toEqual(['Hotel Barato'])
    expect(screen.getByText(/^1 de 3 hotéis/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Casais' }))
    const painel = screen.getByRole('tabpanel')
    expect(within(painel).getByText('Romântico')).toBeInTheDocument()
    expect(screen.getByText(/não foram localizados no mapa/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Booking.com' })).toHaveAttribute('href', expect.stringContaining('Hotel+Barato'))
    // o nome abre a ficha desse hotel (Google Hotéis, nome + cidade + datas), não uma pesquisa solta
    expect(screen.getByRole('link', { name: 'Hotel Barato' })).toHaveAttribute('href', expect.stringMatching(/google\.com\/travel\/search\?q=Hotel%20Barato%2C%20/))
    expect(screen.getByRole('link', { name: 'TripAdvisor' })).toHaveAttribute('href', expect.stringContaining('Hotel%20Barato%20Roma'))
  })

  it('Transportes: alterna entre chegada e destino e mostra recomendações', async () => {
    wrap(<Transport trip={mod(base, 'transport', transportRoma)} />)
    expect(screen.getAllByText('Avião').length).toBeGreaterThan(0)
    expect(screen.getByText(/Não disponível: Comboio/)).toBeInTheDocument()
    expect(screen.getByLabelText('Conforto: 4 de 5')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'No destino' }))
    expect(screen.getAllByText('Metro').length).toBeGreaterThan(0)
    expect(screen.queryByText('Avião')).not.toBeInTheDocument()
    expect(screen.getByText(/Do aeroporto ao hotel de noite/)).toBeInTheDocument()
    expect(screen.getByText('Roma Pass 72h')).toBeInTheDocument()
  })
})
