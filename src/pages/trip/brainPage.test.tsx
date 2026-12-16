import * as React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Brain from './Brain'
import { ConflictBell } from '@/components/InsightsPanel'
import { createTripObject, db, defaultProfile, saveTrip } from '@/lib/db'
import { hashInputs } from '@/lib/llm/hash'
import type { ModuleKey, Trip } from '@/lib/types'
import { useSettings } from '@/store/settingsStore'
import { brainRoma, hotelsRoma, itineraryRoma, overviewRoma } from '@/test/fixtures/roma'

vi.mock('@/components/Lazy', () => ({ Map: () => null, ClimateChart: () => null, BudgetChart: () => null }))
vi.mock('@/lib/apis/osrm', () => ({ route: vi.fn().mockResolvedValue({ minutos: 9, km: 0.7, estimado: false }) }))
const chat = vi.hoisted(() => ({ fn: vi.fn() }))
vi.mock('@/lib/llm', () => ({ createProvider: () => ({ chat: chat.fn }) }))

const base = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-02' })
const mod = (t: Trip, key: ModuleKey, data: unknown): Trip => ({ ...t, modules: { ...t.modules, [key]: { data, sources: [], generatedAt: '2026-01-01', model: 'm', inputsHash: hashInputs(t) } } })
const cheia = () => [['overview', overviewRoma], ['hotels', hotelsRoma], ['itinerary', itineraryRoma], ['brain', brainRoma]].reduce((t, [k, d]) => mod(t, k as ModuleKey, d), base)
const LIVE = (t0: Trip) => function Live() { const [t, setT] = React.useState(t0); React.useEffect(() => { const i = setInterval(() => void db.trips.get(t0.id).then((x) => x && setT(x)), 30); return () => clearInterval(i) }, []); return <MemoryRouter><Brain trip={t} /></MemoryRouter> }
async function* partes(...p: string[]) { for (const x of p) { await Promise.resolve(); yield x } }

beforeEach(async () => {
  await db.trips.clear(); await db.chats.clear(); chat.fn.mockReset()
  useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: 'k', pesquisaWeb: true } })
})

describe('Segundo cérebro', () => {
  it('lista os insights (regras + LLM) e permite ignorar um', async () => {
    const t = cheia(); await saveTrip(t)
    const Live = LIVE(t); render(<Live />)
    expect(screen.getByText('Bilhete de 72 h compensa')).toBeInTheDocument()
    expect(screen.getByText('Giardino degli Aranci')).toBeInTheDocument()
    expect(screen.queryByText(/Conflito no dia 2/)).toBeNull() // conflitos ficam escondidos no sino
    await userEvent.setup().click(screen.getByLabelText('Ignorar «Bilhete de 72 h compensa»'))
    await waitFor(() => expect(screen.queryByText('Bilhete de 72 h compensa')).toBeNull())
    expect((await db.trips.get(t.id))!.insightsDispensados).toEqual(['llm:poupanca:Bilhete de 72 h compensa'])
    await userEvent.setup().click(screen.getByRole('button', { name: /Mostrar ignorados/ }))
    await screen.findByText('Bilhete de 72 h compensa')
  })

  it('o chat faz streaming, guarda o histórico e envia contexto da viagem + pesquisa', async () => {
    const t = cheia(); await saveTrip(t)
    chat.fn.mockImplementation(() => partes('Podes poupar ', '30 €.\n\nSugestões: 1) ...'))
    const Live = LIVE(t); render(<Live />)
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Mensagem'), 'Como poupar?')
    await u.click(screen.getByRole('button', { name: 'Enviar' }))
    await screen.findByText(/Podes poupar 30 €\./)
    const [msgs, opts] = chat.fn.mock.calls[0]
    expect(msgs).toEqual([{ role: 'user', content: 'Como poupar?' }])
    expect(opts.useSearch).toBe(true)
    expect(opts.system).toContain('### hotels')
    expect(opts.system).toContain('sugere 1 a 3 decisões')
    await waitFor(async () => expect((await db.chats.toArray()).map((m) => m.role)).toEqual(['user', 'assistant']))
    // segunda pergunta leva o histórico anterior
    chat.fn.mockImplementation(() => partes('Ok.'))
    await u.type(screen.getByLabelText('Mensagem'), 'E de chuva?')
    await u.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(chat.fn).toHaveBeenCalledTimes(2))
    expect(chat.fn.mock.calls[1][0].map((m: { role: string }) => m.role)).toEqual(['user', 'assistant', 'user'])
  })

  it('botões rápidos enviam a pergunta pré-definida', async () => {
    const t = cheia(); await saveTrip(t)
    chat.fn.mockImplementation(() => partes('Resposta.'))
    const Live = LIVE(t); render(<Live />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Plano para chuva' }))
    await waitFor(() => expect(chat.fn).toHaveBeenCalled())
    expect(chat.fn.mock.calls[0][0][0].content).toContain('chover')
  })

  it('proposta com «Aplicar»: só altera depois do clique e mostra «Aplicado»', async () => {
    const t = cheia(); await saveTrip(t)
    const alvo = hotelsRoma.hoteis[1].nome
    chat.fn.mockImplementation(() => partes('Sugiro mudar.\n```acao\n', `{"tipo":"trocar_hotel_base","nome":"${alvo}","motivo":"mais barato"}\n`, '```\n'))
    const Live = LIVE(t); render(<Live />)
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Mensagem'), 'Trocar hotel?')
    await u.click(screen.getByRole('button', { name: 'Enviar' }))
    const botao = await screen.findByRole('button', { name: 'Aplicar' })
    expect(screen.queryByText(/```/)).toBeNull()
    expect(((await db.trips.get(t.id))!.modules.itinerary!.data as { hotelBase: { nome: string } }).hotelBase.nome).toBe('Hotel Família') // ainda não mudou
    await u.click(botao)
    await screen.findByRole('button', { name: 'Aplicado' })
    const guardado = (await db.trips.get(t.id))!.modules.itinerary!.data as { hotelBase: { nome: string; motivo: string } }
    expect(guardado.hotelBase).toEqual({ nome: alvo, motivo: 'mais barato' })
    expect((await db.chats.toArray()).find((m) => m.role === 'assistant')!.aplicadas).toEqual([0])
  })

  it('ação que não se pode aplicar mostra o motivo', async () => {
    const t = cheia(); await saveTrip(t)
    chat.fn.mockImplementation(() => partes('```acao\n{"tipo":"trocar_hotel_base","nome":"Hotel Inventado","motivo":""}\n```'))
    const Live = LIVE(t); render(<Live />)
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Mensagem'), 'x')
    await u.click(screen.getByRole('button', { name: 'Enviar' }))
    await u.click(await screen.findByRole('button', { name: 'Aplicar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('não está na lista de hotéis')
  })

  it('mostra erros do fornecedor sem perder a pergunta; sem chave desativa o chat', async () => {
    const t = cheia(); await saveTrip(t)
    chat.fn.mockImplementation(() => (async function* () { throw new Error('Quota esgotada'); yield '' })())
    const Live = LIVE(t); render(<Live />)
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Mensagem'), 'olá')
    await u.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Quota esgotada')).toBeInTheDocument()
    expect((await db.chats.toArray()).map((m) => m.role)).toEqual(['user'])
  })
  it('sem chave: aviso e campo desativado', () => {
    useSettings.setState({ settings: { ...useSettings.getState().settings, apiKey: '' } })
    render(<MemoryRouter><Brain trip={cheia()} /></MemoryRouter>)
    expect(screen.getByLabelText('Mensagem')).toBeDisabled()
    expect(screen.getAllByText(/Falta a chave/).length).toBeGreaterThan(0)
  })
})

describe('Sino de conflitos', () => {
  it('mostra a contagem, esconde os conflitos até abrir e liga à página de resolução', async () => {
    const t = cheia(); await saveTrip(t)
    render(<MemoryRouter><ConflictBell trip={t} /></MemoryRouter>)
    const sino = screen.getByRole('button', { name: /Conflitos: \d+/ })
    expect(screen.queryByText(/Conflito no dia 2/)).toBeNull()
    await userEvent.setup().click(sino)
    expect(screen.getByText(/Conflito no dia 2/)).toBeInTheDocument()
    const links = screen.getAllByRole('link', { name: /Resolver/ })
    expect(links[0]).toHaveAttribute('href', expect.stringMatching(new RegExp(`/viagem/${t.id}/itinerario\\?dia=2`)))
  })
})
