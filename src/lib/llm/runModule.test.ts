import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createTripObject, defaultProfile } from '../db'
import { LLMError } from './errors'
import { hashInputs } from './hash'
import type { LLMProvider } from './provider'
import { buildDependencyContext, runModule, type ModuleDef } from './runModule'

const trip = createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, dataInicio: '2026-05-01' })
const def: ModuleDef<{ n: number }> = { key: 'overview', schema: z.object({ n: z.number() }), prompt: () => 'faz X' }

function provider(structure: LLMProvider['structure']): LLMProvider {
  return {
    research: vi.fn().mockResolvedValue({ text: 'texto pesquisado', sources: [{ title: 'S', url: 'https://s' }] }),
    structure,
    chat: async function* () { /* não usado */ },
  }
}

describe('runModule', () => {
  it('pesquisa, estrutura, valida e devolve resultado com fontes e hash', async () => {
    const p = provider(vi.fn().mockResolvedValue({ n: 3 }))
    const steps: string[] = []
    const r = await runModule(def, trip, p, { model: 'm', onProgress: (s) => steps.push(s) })
    expect(r.data).toEqual({ n: 3 })
    expect(r.sources).toHaveLength(1)
    expect(r.model).toBe('m')
    expect(r.inputsHash).toBe(hashInputs(trip))
    expect(steps).toEqual(['A pesquisar fontes…', 'A organizar resultados…'])
    const prompt = (p.research as ReturnType<typeof vi.fn>).mock.calls[0][0] as string
    expect(prompt).toContain('Destino: Roma')
    expect(prompt).toContain('faz X')
  })

  it('repete uma vez com os erros de validação como feedback', async () => {
    const s = vi.fn().mockResolvedValueOnce({ n: 'x' }).mockResolvedValueOnce({ n: 7 })
    const r = await runModule(def, trip, provider(s), { model: 'm' })
    expect(r.data.n).toBe(7)
    expect(s.mock.calls[1][2].feedback).toContain('n:')
  })

  it('falha com texto bruto preservado se a validação falhar duas vezes', async () => {
    const s = vi.fn().mockResolvedValue({ n: 'x' })
    await expect(runModule(def, trip, provider(s), { model: 'm' })).rejects.toMatchObject({ kind: 'invalid', rawText: 'texto pesquisado' })
    expect(s).toHaveBeenCalledTimes(2)
  })

  it('JSON ilegível duas vezes preserva o texto', async () => {
    const s = vi.fn().mockRejectedValue(new LLMError('invalid', 'x', 'lixo'))
    await expect(runModule(def, trip, provider(s), { model: 'm' })).rejects.toMatchObject({ kind: 'invalid', rawText: 'texto pesquisado' })
  })

  it('erros que não são de formato propagam logo (ex.: quota)', async () => {
    const s = vi.fn().mockRejectedValue(new LLMError('quota'))
    await expect(runModule(def, trip, provider(s), { model: 'm' })).rejects.toMatchObject({ kind: 'quota' })
    expect(s).toHaveBeenCalledTimes(1)
  })

  it('aplica pós-processamento e inclui contexto de módulos dependentes', async () => {
    const t2 = { ...trip, modules: { hotels: { data: { h: 1 }, sources: [], generatedAt: '', model: '', inputsHash: '' } } }
    const d2: ModuleDef<{ n: number }> = { ...def, dependsOn: ['hotels', 'transport'], postProcess: async (d, _t, progress) => { progress('A calcular rotas…'); return { n: d.n * 2 } } }
    const p = provider(vi.fn().mockResolvedValue({ n: 4 }))
    const r = await runModule(d2, t2, p, { model: 'm' })
    expect(r.data.n).toBe(8)
    expect((p.research as ReturnType<typeof vi.fn>).mock.calls[0][0]).toContain('"h":1')
  })

  it('buildDependencyContext trunca contextos enormes', () => {
    const big = { ...trip, modules: { hotels: { data: 'x'.repeat(50000), sources: [], generatedAt: '', model: '', inputsHash: '' } } }
    expect(buildDependencyContext(big, ['hotels']).length).toBeLessThan(25000)
  })

  it('cada módulo tem a sua parte do contexto e os extras calculados são omitidos', () => {
    const m = (data: unknown) => ({ data, sources: [], generatedAt: '', model: '', inputsHash: '' })
    const t = { ...trip, modules: { overview: m({ a: 'x'.repeat(40000), extras: { clima: [1, 2, 3] } }), hotels: m({ h: 'HOTEL_OK' }) } }
    const ctx = buildDependencyContext(t, ['overview', 'hotels', 'transport'], 1000)
    expect(ctx).toContain('HOTEL_OK') // não foi empurrado para fora pelo módulo grande
    expect(ctx).toContain('truncado')
    expect(ctx).not.toContain('clima')
    expect(ctx).not.toContain('### transport') // módulo por gerar não aparece
  })

  it('hashInputs muda com o destino e é estável', () => {
    expect(hashInputs(trip)).toBe(hashInputs({ ...trip }))
    expect(hashInputs(trip)).not.toBe(hashInputs({ ...trip, destino: 'Paris' }))
  })
})
