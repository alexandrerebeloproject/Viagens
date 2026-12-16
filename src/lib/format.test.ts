import { describe, expect, it } from 'vitest'
import { daysBetween, daysUntil } from './format'

describe('format', () => {
  it('conta dias inclusivos', () => {
    expect(daysBetween('2026-05-01', '2026-05-05')).toBe(5)
    expect(daysBetween(undefined, '2026-05-05')).toBeUndefined()
  })
  it('dias até à partida', () => {
    expect(daysUntil('2026-05-10', new Date(2026, 4, 7, 15))).toBe(3)
  })
})
