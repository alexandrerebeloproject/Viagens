import { describe, expect, it, vi } from 'vitest'
import { avisoCopia } from './copias'
import { createTripObject, db, defaultProfile } from './db'
import { lembretes } from './lembretes'
import { comReutilizacao } from './llm/reutilizar'
import type { LLMProvider } from './llm/provider'
import { codificar, criarPartilha, descodificar, linkPartilha, textoPartilha } from './partilha'
import type { ItemPlano, Trip } from './types'

const com = (itens: ItemPlano[], extra: Partial<Trip> = {}) => createTripObject({
  origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, dataInicio: '2027-03-10', dataFim: '2027-03-14',
  planoFinal: { concluidoEm: '2027-01-01', atualizadoEm: '2027-01-01', itens, notas: '' }, ...extra,
})
const item = (p: Partial<ItemPlano>): ItemPlano => ({ id: p.titulo ?? 'x', titulo: 'x', categoria: 'outro', reservado: true, ...p })

describe('lembrete de cópia de segurança', () => {
  const agora = new Date('2027-03-01T12:00:00Z')
  it('avisa se nunca houve cópia ou se é antiga e houve alterações', () => {
    expect(avisoCopia({ nViagens: 0, agora })).toBeUndefined()
    expect(avisoCopia({ nViagens: 1, agora })).toMatch(/Ainda não/)
    expect(avisoCopia({ nViagens: 1, ultimaCopia: '2027-01-01T00:00:00Z', ultimaAlteracao: '2027-02-01T00:00:00Z', agora })).toMatch(/há 59 dias/)
    expect(avisoCopia({ nViagens: 1, ultimaCopia: '2027-01-01T00:00:00Z', ultimaAlteracao: '2026-12-01T00:00:00Z', agora })).toBeUndefined()
    expect(avisoCopia({ nViagens: 1, ultimaCopia: '2027-02-25T00:00:00Z', ultimaAlteracao: '2027-02-28T00:00:00Z', agora })).toBeUndefined()
  })
})

describe('lembretes', () => {
  it('avisa do voo, do fim do cancelamento e do check-out', () => {
    const t = com([
      item({ titulo: 'Voo TAP', categoria: 'transporte', data: '2027-03-10', hora: '08:00' }),
      item({ titulo: 'Hotel A', categoria: 'hotel', data: '2027-03-10', cancelarAte: '2027-03-11' }),
    ])
    const antes = lembretes([t], new Date(2027, 2, 9, 12))
    expect(antes.map((l) => l.texto)).toEqual([expect.stringMatching(/^Voo amanhã às 08:00/), expect.stringMatching(/termina daqui a 2 dias/)])
    expect(lembretes([t], new Date(2027, 2, 14, 9)).map((l) => l.texto)).toEqual(['Check-out hoje: Hotel A.'])
    expect(lembretes([t], new Date(2027, 1, 1))).toEqual([])
  })
})

describe('partilha do plano', () => {
  const t = com([item({ titulo: 'Coliseu', data: '2027-03-11', hora: '10:00', referencia: 'ABC123', link: 'https://exemplo.pt/b', preco: 50 })])
  it('não leva códigos de reserva nem preços, a não ser que se peça (só os códigos)', () => {
    expect(JSON.stringify(criarPartilha(t))).not.toMatch(/ABC123|50/)
    expect(textoPartilha(criarPartilha(t, { codigos: true }))).toContain('• 10:00 Coliseu (ref. ABC123)')
  })
  it('o link pode ser lido de volta', async () => {
    const p = criarPartilha(t)
    const url = await linkPartilha(p, 'https://x.pt/Viagens/')
    expect(url).toMatch(/^https:\/\/x\.pt\/Viagens\/#\/ver\/[\w-]+$/)
    expect(await descodificar(url.split('/ver/')[1])).toEqual(p)
  })
  it('recusa lixo e retira links que não sejam https', async () => {
    await expect(descodificar('nao-e-um-plano')).rejects.toThrow(/não é válido/)
    const mau = { ...criarPartilha(t), dias: [{ d: 'x', i: [{ t: 'clica', u: 'javascript:alert(1)' }] }] }
    expect((await descodificar(await codificar(mau))).dias[0].i[0].u).toBeUndefined()
  })
})

describe('reaproveitar pesquisas', () => {
  const fake = () => {
    const research = vi.fn(async () => ({ text: 'r', sources: [] }))
    return { research, provider: { research, structure: vi.fn(), chat: vi.fn() } as unknown as LLMProvider }
  }
  const o = { model: 'm', pesquisaWeb: true, fresco: false }
  it('um pedido igual não volta a pesquisar; regenerar, pedido diferente ou expirado pesquisam', async () => {
    await db.cache.clear()
    const { research, provider } = fake()
    const pedir = (p: string, extra = {}) => comReutilizacao(provider, { ...o, ...extra }).provider.research(p, { system: 's' })
    await pedir('a'); await pedir('a')
    expect(research).toHaveBeenCalledTimes(1)
    await pedir('b'); await pedir('a', { fresco: true }); await pedir('a', { agora: () => Date.now() + 4 * 86400000 })
    expect(research).toHaveBeenCalledTimes(4)
  })
  it('esquece a pesquisa que deu uma resposta inválida', async () => {
    await db.cache.clear()
    const { research, provider } = fake()
    const a = comReutilizacao(provider, o)
    await a.provider.research('c', { system: 's' }); await a.esquecer()
    await comReutilizacao(provider, o).provider.research('c', { system: 's' })
    expect(research).toHaveBeenCalledTimes(2)
  })
})
