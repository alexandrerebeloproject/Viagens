import { describe, expect, it } from 'vitest'
import {
  CATEGORIA_LABEL, compararOrcamento, converter, editarImprevistos, editarValor, imprevistos, parcelas, porDia, porPessoa, subtotal, total,
} from './budget'
import { budgetRoma } from '@/test/fixtures/roma'

describe('budget.ts', () => {
  it('calcula subtotal, imprevistos (10%) e total por cenário', () => {
    expect(subtotal(budgetRoma, 'economico')).toBe(750)
    expect(imprevistos(budgetRoma, 'economico')).toBe(75)
    expect(total(budgetRoma, 'economico')).toBe(825)
    expect(subtotal(budgetRoma, 'intermedio')).toBe(1560)
    expect(total(budgetRoma, 'intermedio')).toBe(1716)
  })
  it('imprevistos configuráveis e robustos a valores inválidos', () => {
    expect(total({ ...budgetRoma, imprevistosPct: 0 }, 'economico')).toBe(750)
    expect(total({ ...budgetRoma, imprevistosPct: -5 }, 'economico')).toBe(750)
    expect(total({ ...budgetRoma, imprevistosPct: Number.NaN }, 'economico')).toBe(750)
    const sujo = { ...budgetRoma, categorias: [{ ...budgetRoma.categorias[0], economico: { valor: Number.NaN, detalhe: '' } }] }
    expect(subtotal(sujo, 'economico')).toBe(0)
  })
  it('por pessoa e por dia (sem dividir por zero)', () => {
    expect(porPessoa(825, 2)).toBe(412.5)
    expect(porPessoa(825, 0)).toBe(825)
    expect(porDia(825, 4)).toBe(206.25)
    expect(porDia(100, 0)).toBe(100)
  })
  it('parcelas somam ~100% e incluem imprevistos', () => {
    const p = parcelas(budgetRoma, 'economico')
    expect(p.at(-1)?.categoria).toBe('imprevistos')
    expect(p.at(-1)?.valor).toBe(75)
    expect(Math.round(p.reduce((s, x) => s + x.pct, 0))).toBe(100)
    expect(p.find((x) => x.categoria === 'voos')?.pct).toBe(24.24)
    expect(parcelas({ categorias: [], imprevistosPct: 10 }, 'economico').every((x) => x.pct === 0)).toBe(true)
  })
  it('compara com o orçamento do utilizador', () => {
    expect(compararOrcamento(825)).toEqual({ estado: 'sem_orcamento', diferenca: 0, pct: 0 })
    expect(compararOrcamento(825, 0).estado).toBe('sem_orcamento')
    expect(compararOrcamento(825, 1000)).toEqual({ estado: 'dentro', diferenca: 175, pct: 82.5 })
    expect(compararOrcamento(825, 825).estado).toBe('dentro')
    expect(compararOrcamento(1716, 1500)).toEqual({ estado: 'excedido', diferenca: -216, pct: 114.4 })
  })
  it('converte moeda', () => {
    expect(converter(100, 4.97)).toBe(497)
    expect(converter(100)).toBeUndefined()
    expect(converter(100, 0)).toBeUndefined()
  })
  it('edita valores sem mutar e ignora entradas inválidas', () => {
    const novo = editarValor(budgetRoma, 'hoteis', 'economico', 300.456)
    expect(novo.categorias.find((c) => c.categoria === 'hoteis')?.economico.valor).toBe(300.46)
    expect(novo.categorias.find((c) => c.categoria === 'hoteis')?.economico.detalhe).toBe('3 × 90 €')
    expect(budgetRoma.categorias.find((c) => c.categoria === 'hoteis')?.economico.valor).toBe(270)
    expect(total(novo, 'economico')).toBeGreaterThan(total(budgetRoma, 'economico'))
    expect(editarValor(budgetRoma, 'hoteis', 'economico', -1)).toBe(budgetRoma)
    expect(editarValor(budgetRoma, 'hoteis', 'economico', Number.NaN)).toBe(budgetRoma)
    expect(editarImprevistos(budgetRoma, 15).imprevistosPct).toBe(15)
    expect(editarImprevistos(budgetRoma, 101)).toBe(budgetRoma)
    expect(editarImprevistos(budgetRoma, -1)).toBe(budgetRoma)
  })
  it('tem rótulo para todas as categorias', () => {
    for (const c of [...budgetRoma.categorias.map((x) => x.categoria), 'imprevistos']) expect(CATEGORIA_LABEL[c]).toBeTruthy()
  })
})
