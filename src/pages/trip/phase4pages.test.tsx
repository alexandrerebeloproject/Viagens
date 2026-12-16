import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Experiences from './Experiences'
import Itinerary from './Itinerary'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { ItineraryData } from '@/lib/schemas/itinerary'
import type { ModuleKey, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { experiencesRoma, itineraryRoma } from '@/test/fixtures/roma'

vi.mock('@/components/Lazy', () => ({
  Map: ({ markers, route }: { markers: { label: string; number?: number }[]; route?: boolean }) => (
    <div data-testid="map" data-route={String(!!route)}>{markers.map((m) => `${m.number ?? ''}${m.label}`).join('|')}</div>
  ),
  ClimateChart: () => null,
}))
vi.mock('@/lib/apis/osrm', () => ({ route: vi.fn().mockResolvedValue({ minutos: 9, km: 0.7, estimado: false }) }))

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, dataInicio: '2026-05-01', dataFim: '2026-05-02' })
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({
  ...t, modules: { ...t.modules, [key]: { data, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } },
})
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

beforeEach(async () => {
  await db.trips.clear()
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k' } })
})

describe('Experiências', () => {
  it('mostra o top por valor, badges e filtra por categoria', async () => {
    wrap(<Experiences trip={mod(base, 'experiences', experiencesRoma)} />)
    expect(screen.getByRole('heading', { name: 'Melhor relação entre preço e experiência' })).toBeInTheDocument()
    expect(screen.getByText('Grátis e memorável.')).toBeInTheDocument()
    expect(screen.getAllByText('joia escondida').length).toBeGreaterThan(0)
    expect(screen.getAllByText('grátis').length).toBeGreaterThan(0)
    // por omissão, a gratuita vem primeiro (maior índice de valor)
    const nomes = () => within(screen.getByRole('tabpanel')).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    expect(nomes()[0]).toBe('Passeio ao pôr do sol em Gianicolo')
    await userEvent.click(screen.getByRole('tab', { name: /Gastronomia \(2\)/ }))
    expect(nomes()).toEqual(['Aula de massa fresca', 'Jantar privado com chef'])
    expect(screen.getAllByRole('link', { name: 'GetYourGuide' })[0]).toHaveAttribute('href', expect.stringContaining('getyourguide.pt'))
  })

  it('sem itinerário avisa que é preciso gerá-lo primeiro', () => {
    wrap(<Experiences trip={mod(base, 'experiences', experiencesRoma)} />)
    expect(screen.getAllByText(/Gera primeiro o itinerário/).length).toBe(4)
  })

  it('adiciona a experiência ao dia escolhido e guarda na base de dados', async () => {
    const t = mod(mod(base, 'experiences', experiencesRoma), 'itinerary', itineraryRoma)
    await saveTrip(t)
    wrap(<Experiences trip={t} />)
    await userEvent.click(screen.getByRole('tab', { name: /Gastronomia/ }))
    await userEvent.selectOptions(screen.getByLabelText('Dia para Aula de massa fresca'), '2')
    await userEvent.click(within(within(screen.getByRole('tabpanel')).getByRole('heading', { name: 'Aula de massa fresca' }).closest('li')!).getByRole('button', { name: 'Adicionar ao itinerário' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/Adicionada ao dia 2 às \d\d:\d\d/))
    const it = (await db.trips.get(base.id))!.modules.itinerary!.data as ItineraryData
    expect(it.dias[1].blocos.map((b) => b.atividade)).toContain('Aula de massa fresca')
    expect(it.dias[0].blocos).toHaveLength(3) // o outro dia não mudou
  })
})

describe('Itinerário', () => {
  const trip = mod(base, 'itinerary', itineraryRoma)

  it('mostra tema, zona, horários, deslocações, custos e reservas do dia 1', () => {
    wrap(<Itinerary trip={trip} />)
    expect(screen.getByRole('heading', { name: /Dia 1 — Roma antiga/ })).toBeInTheDocument()
    expect(screen.getByText(/Zona: Monti \/ Fórum/)).toBeInTheDocument()
    expect(screen.getByText('Deslocações: 25 min')).toBeInTheDocument()
    expect(screen.getByText(/Base:/).closest('p')).toHaveTextContent('Hotel Família')
    expect(screen.getByText('💡 Entra pelo acesso do Fórum.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /reservar antes/ })).toHaveAttribute('href', expect.stringContaining('getyourguide.pt/s/?q=Coliseu%20Roma'))
    expect(screen.getByText(/Trattoria Monti/)).toBeInTheDocument()
    expect(screen.getByText(/melhor às 07:30/)).toBeInTheDocument()
    expect(screen.getByText('Museus Capitolinos')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument() // dia 1 está bem
  })

  it('mapa do dia com pontos numerados e linha de percurso', () => {
    const comCoords = mod(base, 'itinerary', { ...itineraryRoma, dias: itineraryRoma.dias.map((d) => ({ ...d, blocos: d.blocos.map((b, i) => ({ ...b, local: { ...b.local, lat: 41.9 + i / 100, lon: 12.5 } })) })) })
    wrap(<Itinerary trip={comCoords} />)
    expect(screen.getByTestId('map')).toHaveTextContent('1Coliseu|2Almoço em Monti|3Fórum Romano')
    expect(screen.getByTestId('map')).toHaveAttribute('data-route', 'true')
  })

  it('dia com deslocação excessiva e horários em conflito ficam recolhidos num bloco por dia', async () => {
    wrap(<Itinerary trip={trip} />)
    expect(screen.getByRole('tab', { name: 'Dia 2 ⚠' })).toBeInTheDocument()
    expect(screen.queryByText(/dia\(s\) com deslocação excessiva/)).toBeNull()
    await userEvent.click(screen.getByRole('tab', { name: 'Dia 2 ⚠' }))
    const bloco = screen.getByText(/Conflitos deste dia/).closest('details')!
    expect(bloco).not.toHaveAttribute('open')
    const alertas = bloco.textContent ?? ''
    expect(alertas).toMatch(/muita deslocação \(95 min/)
    expect(alertas).toMatch(/Museus do Vaticano.*termina às 11:30/)
  })

  it('exportar .ics fica desativado sem data de início', () => {
    wrap(<Itinerary trip={{ ...trip, dataInicio: undefined, dataFim: undefined }} />)
    expect(screen.getByRole('button', { name: /Exportar calendário/ })).toBeDisabled()
    expect(screen.getByText(/Define a data de início/)).toBeInTheDocument()
  })

  it('exportar .ics descarrega um ficheiro de calendário', async () => {
    const create = vi.fn(() => 'blob:x'); const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    wrap(<Itinerary trip={trip} />)
    await userEvent.click(screen.getByRole('button', { name: /Exportar calendário/ }))
    expect(click).toHaveBeenCalled()
    const blob = (create.mock.calls[0] as unknown as [Blob])[0]
    expect(blob.type).toContain('text/calendar')
    expect(await blob.text()).toContain('BEGIN:VCALENDAR')
    click.mockRestore()
  })

  it('remover uma atividade atualiza o itinerário guardado', async () => {
    await saveTrip(trip)
    wrap(<Itinerary trip={trip} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remover Fórum Romano' }))
    await waitFor(async () => {
      const it = (await db.trips.get(base.id))!.modules.itinerary!.data as ItineraryData
      expect(it.dias[0].blocos.map((b) => b.atividade)).toEqual(['Coliseu', 'Almoço em Monti'])
    })
  })
})
