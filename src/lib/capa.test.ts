import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTripObject, db, defaultProfile, defaultSettings } from './db'
import { capaAutomatica, chaveCapa, chaveGemini, cidadesDaViagem, criarCapa, erroCapaCurto, gerarImagem, promptCapa, urlPollinations } from './capa'
import { LLMError } from './llm/errors'
import type { Settings } from './types'

const PNG = btoa('png-falso')
const respostaImagem = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PNG } }] } }] }), { status: 200 })
const settings = (o: Partial<Settings> = {}): Settings => ({ ...defaultSettings, provider: 'gemini', apiKey: 'k', geradorCapas: 'gemini', ...o })

afterEach(() => vi.restoreAllMocks())

describe('capas com IA', () => {
  it('usa as cidades do roteiro (sem repetidos) ou o destino', () => {
    expect(cidadesDaViagem({ destino: 'Roma, Itália' })).toEqual(['Roma, Itália'])
    const etapas = ['Milão', 'Veneza', 'milão'].map((cidade, i) => ({ id: String(i), cidade, diaInicio: 1, diaFim: 2, tripId: 'x' }))
    expect(cidadesDaViagem({ destino: 'Milão → Veneza', etapas })).toEqual(['Milão', 'Veneza'])
    expect(chaveCapa({ destino: 'x', etapas })).toBe('milão | veneza')
  })

  it('pede uma fotografia ao pôr do sol com os monumentos de todas as cidades', () => {
    const p = promptCapa(['Milão', 'Veneza'])
    expect(p).toMatch(/Milão; Veneza/)
    expect(p).toMatch(/monuments/)
    expect(p).toMatch(/Golden hour/)
    expect(p).toMatch(/No text/)
  })

  it('usa a chave do Gemini mesmo com outro fornecedor ativo', () => {
    expect(chaveGemini({ provider: 'gemini', apiKey: ' a ' })).toBe('a')
    expect(chaveGemini({ provider: 'anthropic', apiKey: 'b', guardados: { gemini: { apiKey: 'g', model: 'm' } } })).toBe('g')
    expect(chaveGemini({ provider: 'anthropic', apiKey: 'b' })).toBeUndefined()
  })

  it('gera a imagem e devolve-a como Blob', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(respostaImagem())
    const b = await gerarImagem({ apiKey: 'k', model: 'gemini-2.5-flash-image', prompt: 'p' })
    expect(b.type).toBe('image/png')
    expect(b.size).toBe('png-falso'.length)
    const [url, init] = f.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/models/gemini-2.5-flash-image:generateContent')
    expect(JSON.parse(init.body as string).generationConfig.responseModalities).toEqual(['IMAGE'])
  })

  it('explica quando o modelo não devolve imagem ou não existe', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'não' }] } }] })))
    await expect(gerarImagem({ apiKey: 'k', model: 'm', prompt: 'p' })).rejects.toThrow(/nenhuma imagem/)
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{}', { status: 404 }))
    await expect(gerarImagem({ apiKey: 'k', model: 'm', prompt: 'p' })).rejects.toThrow(/Modelo não encontrado/)
  })

  it('cria e guarda a capa da viagem', async () => {
    const t = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile })
    await db.trips.put(t)
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(respostaImagem())
    const put = vi.spyOn(db.capas, 'put').mockResolvedValue(t.id)
    await criarCapa(t, settings({ modeloImagem: 'modelo-x' }))
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ tripId: t.id, cidades: 'roma', modelo: 'modelo-x' }))
  })

  it('por omissão usa o Pollinations, gratuito e sem chave', async () => {
    const t = createTripObject({ origem: 'Lisboa', destino: 'Veneza', perfil: defaultProfile })
    await db.trips.put(t)
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Uint8Array(2000), { status: 200, headers: { 'Content-Type': 'image/jpeg' } }))
    const put = vi.spyOn(db.capas, 'put').mockResolvedValue(t.id)
    await criarCapa(t, { ...defaultSettings, apiKey: '' })
    const url = String(f.mock.calls[0][0])
    expect(url).toMatch(/^https:\/\/image\.pollinations\.ai\/prompt\//)
    expect(decodeURIComponent(url)).toContain('Veneza')
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ tripId: t.id, modelo: 'pollinations/flux' }))
    expect(urlPollinations('p', 7)).toContain('seed=7')
  })

  it('mostra mensagens de erro curtas', async () => {
    expect(erroCapaCurto(new LLMError('quota', 'You exceeded your current quota... muito texto'), 'gemini')).toBe('O teu plano do Gemini não inclui imagens. Em Definições, escolhe o gerador gratuito (Pollinations) ou ativa a faturação na Google.')
    expect(erroCapaCurto(new LLMError('quota'))).toMatch(/ocupado/)
    const t = createTripObject({ origem: 'Lisboa', destino: 'Porto', perfil: defaultProfile })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"error":{"message":"You exceeded your current quota"}}', { status: 429 }))
    await expect(criarCapa(t, settings())).rejects.toThrow(/^O teu plano do Gemini não inclui imagens/)
  })

  it('sem chave do Gemini ou com a opção desligada, não faz pedidos', async () => {
    const f = vi.spyOn(globalThis, 'fetch')
    const t = createTripObject({ origem: 'Lisboa', destino: 'Paris', perfil: defaultProfile })
    await db.settings.put(settings({ apiKey: '' }))
    await capaAutomatica(t)
    await db.settings.put(settings({ capasIA: false }))
    await capaAutomatica(t)
    expect(f).not.toHaveBeenCalled()
    await expect(criarCapa(t, settings({ apiKey: '' }))).rejects.toThrow(/chave do Gemini/)
  })
})
