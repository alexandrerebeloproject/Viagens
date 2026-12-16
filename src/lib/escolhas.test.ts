import { describe, expect, it } from 'vitest'
import { alternarEscolha, ajustarPreco, categoriaDeBloco, marcarReservado, novaEscolha, procurarEscolha, reservadaPorEscolha, resumoEscolhas, totalEscolha } from './escolhas'
import { detetarInsights } from './insights'
import { createTripObject, defaultProfile } from './db'
import type { Trip } from './types'
import { itineraryRoma, overviewRoma } from '@/test/fixtures/roma'

const eur = (min: number, max: number) => ({ min, max, moeda: 'EUR' })
// 4 dias (3 noites), 2 adultos
const base = (): Trip => createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: { ...defaultProfile, adultos: 2, criancas: 0 }, dataInicio: '2026-05-01', dataFim: '2026-05-04', moeda: 'EUR' })

describe('escolhas', () => {
  it('hotel: preço médio × noites × quartos; atividade: × pessoas', () => {
    const t = base()
    const h = novaEscolha(t, { categoria: 'hotel', nome: 'Hotel Barato', money: eur(60, 80), unidade: 'noite' })
    expect(h).toMatchObject({ preco: 70, quantidade: 3, unidade: 'noite' })
    expect(totalEscolha(h, t)).toBe(210)
    const a = novaEscolha(t, { categoria: 'atividade', nome: 'Coliseu', money: eur(16, 18), unidade: 'pessoa' })
    expect(totalEscolha(a, t)).toBe(34)
  })
  it('família: 2 adultos + 2 crianças → 1 quarto e 4 pessoas', () => {
    const t = { ...base(), perfil: { ...defaultProfile, adultos: 2, criancas: 2, idadesCriancas: [5, 8] } }
    expect(totalEscolha(novaEscolha(t, { categoria: 'atividade', nome: 'X', money: eur(10, 10), unidade: 'pessoa' }), t)).toBe(40)
    expect(totalEscolha(novaEscolha(t, { categoria: 'hotel', nome: 'H', money: eur(100, 100), unidade: 'noite' }), t)).toBe(300)
  })
  it('alternar adiciona e retira; reconhece o mesmo local com outro nome', () => {
    let t = base()
    t = { ...t, escolhas: alternarEscolha(t, { categoria: 'atividade', nome: 'Coliseu', money: eur(16, 18), unidade: 'pessoa' }) }
    expect(t.escolhas).toHaveLength(1)
    expect(procurarEscolha(t, 'Visita ao Coliseu')?.nome).toBe('Coliseu')
    t = { ...t, escolhas: alternarEscolha(t, { categoria: 'atividade', nome: 'Visita ao Coliseu', unidade: 'pessoa' }) }
    expect(t.escolhas).toHaveLength(0)
  })
  it('resumo: totais, reservado, por categoria, sem preço e % estimado', () => {
    let t = base()
    const lista = [
      novaEscolha(t, { categoria: 'hotel', nome: 'Hotel Barato', money: eur(60, 80), unidade: 'noite' }),
      novaEscolha(t, { categoria: 'atividade', nome: 'Coliseu', money: eur(16, 18), unidade: 'pessoa' }),
      novaEscolha(t, { categoria: 'atividade', nome: 'Passeio livre', unidade: 'pessoa' }),
    ]
    t = { ...t, escolhas: ajustarPreco(marcarReservado(lista, lista[0].id, true), lista[1].id, 20) }
    const r = resumoEscolhas(t)
    expect(r).toMatchObject({ n: 3, total: 210 + 40, reservadoValor: 210, porReservarValor: 40, nReservadas: 1, nPorReservar: 2, semPreco: 1, estimadoPct: 50 })
    expect(r.porCategoria.map((c) => [c.categoria, c.total, c.pct])).toEqual([['hotel', 210, 84], ['atividade', 40, 16]])
    expect(r.porPessoa).toBe(125)
  })
  it('escolhas noutra moeda não entram no total', () => {
    const t = base()
    const e = { ...novaEscolha(t, { categoria: 'outro', nome: 'Seguro', money: { min: 50, max: 50, moeda: 'USD' }, unidade: 'grupo' }) }
    expect(resumoEscolhas({ ...t, escolhas: [e] })).toMatchObject({ total: 0, moedaDiferente: 1 })
  })
  it('marcar como reservado tira o insight «Reservar: …»', () => {
    let t = base()
    t = { ...t, modules: { overview: { data: overviewRoma, sources: [], generatedAt: '', model: '', inputsHash: '' }, itinerary: { data: itineraryRoma, sources: [], generatedAt: '', model: '', inputsHash: '' } } }
    expect(detetarInsights(t).some((i) => i.id.startsWith('regra:reservar:') && /coliseu/i.test(i.titulo))).toBe(true)
    const e = novaEscolha(t, { categoria: 'atividade', nome: 'Coliseu', money: eur(16, 18), unidade: 'pessoa' })
    t = { ...t, escolhas: marcarReservado([e], e.id, true) }
    expect(reservadaPorEscolha(t, 'Coliseu')).toBe(true)
    expect(detetarInsights(t).some((i) => /Reservar: .*coliseu/i.test(i.titulo))).toBe(false)
  })
  it('classifica refeições do itinerário como restaurante', () => {
    expect(categoriaDeBloco('Almoço em Monti')).toBe('restaurante')
    expect(categoriaDeBloco('Coliseu')).toBe('atividade')
  })
})
