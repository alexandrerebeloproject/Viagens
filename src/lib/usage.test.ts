import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { diaPT, estimar, lerUso, limitesEfetivos, limitesPorOmissao, msAteReposicao, registarLimite, registarUso, ultimoMinuto } from './usage'

beforeEach(async () => { await db.cache.clear() })

describe('uso do Gemini', () => {
  it('o dia conta no fuso do Pacífico', () => {
    expect(diaPT(new Date('2026-12-16T03:00:00Z'))).toBe('2026-12-15') // ainda é 15 em Los Angeles
    expect(diaPT(new Date('2026-12-16T09:00:00Z'))).toBe('2026-12-16')
  })
  it('tempo até à reposição (meia-noite do Pacífico)', () => {
    expect(msAteReposicao(new Date('2026-12-16T07:00:00Z'))).toBe(3600000) // 23:00 PT → falta 1 h
    expect(msAteReposicao(new Date('2026-12-16T08:00:00Z'))).toBe(24 * 3600000) // 00:00 PT
  })
  it('regista pedidos, pesquisas, tokens e modelo; acumula ao longo do dia', async () => {
    const agora = new Date('2026-12-16T12:00:00Z')
    await registarUso({ model: 'm', pesquisa: true, usage: { promptTokenCount: 100, candidatesTokenCount: 50, thoughtsTokenCount: 10 }, agora })
    await registarUso({ model: 'm', pesquisa: false, usage: { promptTokenCount: 200, candidatesTokenCount: 20 }, agora })
    expect(await lerUso(diaPT(agora))).toMatchObject({ pedidos: 2, pesquisas: 1, tokensEntrada: 300, tokensSaida: 80, porModelo: { m: 2 } })
  })
  it('último minuto só conta pedidos recentes', async () => {
    const t = new Date('2026-12-16T12:00:00Z')
    await registarUso({ model: 'm', pesquisa: false, usage: { promptTokenCount: 10 }, agora: new Date(t.getTime() - 120000) })
    await registarUso({ model: 'm', pesquisa: false, usage: { promptTokenCount: 30 }, agora: new Date(t.getTime() - 5000) })
    expect(await ultimoMinuto(t)).toEqual({ pedidos: 1, tokens: 30 })
  })
  it('limite diário marca o dia como esgotado; limite por minuto não', async () => {
    const t = new Date('2026-12-16T12:00:00Z')
    await registarLimite('Quota exceeded for metric ...PerMinute', t)
    expect((await lerUso(diaPT(t))).esgotadoEm).toBeUndefined()
    await registarLimite('Quota exceeded ... GenerateRequestsPerDayPerProjectPerModel', t)
    expect((await lerUso(diaPT(t))).esgotadoEm).toBeDefined()
  })
  it('estimativa de gerações restantes', () => {
    const l = { pedidosDia: 250, pesquisasDia: 100, pedidosMin: 10, tokensMin: 1 }
    const uso = { dia: 'x', pedidos: 50, pesquisas: 40, tokensEntrada: 0, tokensSaida: 0, porModelo: {} }
    expect(estimar(uso, l, true)).toMatchObject({ pedidosRestantes: 200, pesquisasRestantes: 60, geracoes: 60, planearTudo: 7 })
    expect(estimar(uso, l, false).geracoes).toBe(100)
    expect(estimar({ ...uso, esgotadoEm: 'x' }, l, true)).toMatchObject({ geracoes: 0, esgotado: true })
  })
  it('limites: referência por modelo, com valores do utilizador por cima', () => {
    expect(limitesPorOmissao('gemini-flash-lite-latest').pedidosDia).toBeGreaterThan(limitesPorOmissao('gemini-flash-latest').pedidosDia)
    expect(limitesEfetivos({ model: 'gemini-flash-latest', quotaLimites: { pedidosDia: 20 } }).pedidosDia).toBe(20)
  })
})
