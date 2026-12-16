import { describe, expect, it } from 'vitest'
import { addDays, datasCandidatas, datasEmFalta, passoEfetivo, rankingSemanas } from './bestWeek'
import { bestWeekFixture } from '@/test/fixtures/bestWeek'

const base = { janelaInicio: '2027-05-01', janelaFim: '2027-05-28', dias: 7, passo: 7, pessoas: 2 }

describe('melhor semana', () => {
  it('addDays atravessa meses', () => { expect(addDays('2027-05-30', 3)).toBe('2027-06-02') })
  it('datas candidatas: a estadia inteira cabe na janela', () => {
    expect(datasCandidatas(base)).toEqual(['2027-05-01', '2027-05-08', '2027-05-15', '2027-05-22'])
    expect(datasCandidatas({ ...base, passo: 1 }).at(-1)).toBe('2027-05-21') // 22 datas > 14 → passo sobe para 2
  })
  it('limita o nº de candidatas aumentando o passo', () => {
    const p = { janelaInicio: '2027-05-01', janelaFim: '2027-06-30', dias: 7, passo: 1 }
    expect(passoEfetivo(p)).toBeGreaterThan(1)
    expect(datasCandidatas(p).length).toBeLessThanOrEqual(14)
  })
  it('janela exatamente igual à duração dá uma só data', () => {
    expect(datasCandidatas({ ...base, janelaFim: '2027-05-07' })).toEqual(['2027-05-01'])
  })
  it('ranking: soma em código, ordena e marca as parecidas', () => {
    const r = rankingSemanas(bestWeekFixture, base)
    expect(r.map((o) => o.inicio)).toEqual(['2027-05-08', '2027-05-15', '2027-05-01', '2027-05-22'])
    expect(r[0]).toMatchObject({ voos: 220, hoteis: 420, restantes: 300, total: 940, porPessoa: 470, fim: '2027-05-14', maisCaroQueMelhor: 0 })
    expect(r[1]).toMatchObject({ total: 940, parecida: true }) // 220+420+300 vs 220+420+300
    expect(r[2].parecida).toBe(false)
    expect(r[3].maisCaroQueMelhor).toBe(r[3].total - r[0].total)
  })
  it('ignora datas que não são candidatas e duplicados', () => {
    const data = { ...bestWeekFixture, janelas: [...bestWeekFixture.janelas, bestWeekFixture.janelas[0], { ...bestWeekFixture.janelas[0], inicio: '2027-05-03' }] }
    expect(rankingSemanas(data, base)).toHaveLength(4)
  })
  it('deteta datas sem estimativa', () => {
    expect(datasEmFalta({ ...bestWeekFixture, janelas: bestWeekFixture.janelas.slice(0, 2) }, base)).toEqual(['2027-05-15', '2027-05-22'])
  })
})
