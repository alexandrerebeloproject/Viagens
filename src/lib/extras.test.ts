import { describe, expect, it } from 'vitest'
import { createTripObject, defaultProfile } from './db'
import { sugerirBagagem } from './bagagem'
import { buildIcsPlano, eVoo } from './export/ics'
import { detetarInsights } from './insights'
import { totalDespesas } from '@/components/Despesas'
import { estadoPartida } from '@/pages/trip/Summary'
import type { Trip } from './types'

const base = (extra: Partial<Trip> = {}) => createTripObject({ origem: 'Lisboa', destino: 'Roma', perfil: defaultProfile, ...extra })

describe('bagagem', () => {
  it('sugere roupa conforme o tempo', () => {
    const frio = sugerirBagagem(base(), { tMin: 2, tMax: 8, diasChuva: 2, fonte: 'previsao' }, 4)
    expect(frio).toContain('Casaco quente, gorro e luvas')
    expect(frio).toContain('Guarda-chuva compacto ou impermeável')
    const calor = sugerirBagagem(base(), { tMin: 20, tMax: 32, diasChuva: 0, fonte: 'clima' }, 4)
    expect(calor).toContain('Protetor solar')
    expect(calor).not.toContain('Guarda-chuva compacto ou impermeável')
  })
})

describe('despesas', () => {
  it('soma na moeda da viagem e converte as outras', () => {
    const d = [{ id: '1', data: '2026-01-01', descricao: 'a', valor: 10, moeda: 'EUR', categoria: 'outro' as const }, { id: '2', data: '2026-01-01', descricao: 'b', valor: 11, moeda: 'USD', categoria: 'outro' as const }]
    expect(totalDespesas(d, 'EUR')).toEqual({ total: 10, semConversao: 1 })
    expect(totalDespesas(d, 'EUR', { EUR: 1, USD: 1.1 })).toEqual({ total: 20, semConversao: 0 })
  })
})

describe('lembretes', () => {
  const plano = { concluidoEm: '', atualizadoEm: '', notas: '', itens: [
    { id: 'v', categoria: 'transporte' as const, titulo: 'Voo TAP Lisboa-Roma', data: '2026-05-01', hora: '08:30', reservado: true },
    { id: 'h', categoria: 'hotel' as const, titulo: 'Hotel X', cancelarAte: '2026-04-25', reservado: true },
  ] }
  it('reconhece voos', () => { expect(eVoo('Voo TAP', 'transporte')).toBe(true); expect(eVoo('Comboio', 'transporte')).toBe(false) })
  it('gera calendário com alarme de check-in e prazo de cancelamento', () => {
    const ics = buildIcsPlano(base({ planoFinal: plano }), new Date('2026-04-01'))
    expect(ics).toContain('TRIGGER:-PT24H')
    expect(ics).toContain('DTSTART;VALUE=DATE:20260425')
    expect(ics).toContain('Último dia para cancelar sem custos')
  })
  it('avisa do fim do cancelamento grátis e do check-in', () => {
    const ins = detetarInsights(base({ planoFinal: plano }), new Date('2026-04-23T10:00:00'))
    expect(ins.some((i) => i.id.startsWith('regra:cancelar:h') && i.severidade === 'alta')).toBe(true)
    const ins2 = detetarInsights(base({ planoFinal: plano }), new Date('2026-04-30T10:00:00'))
    expect(ins2.some((i) => i.id.startsWith('regra:checkin:v'))).toBe(true)
  })
})

describe('estado da partida', () => {
  it('mostra contagem, dia em curso ou conclusão', () => {
    expect(estadoPartida(12, 5).valor).toBe('Faltam 12 dias')
    expect(estadoPartida(-1, 5).valor).toBe('Dia 2 de 5')
    expect(estadoPartida(-10, 5)).toEqual({ valor: 'Concluída', sub: 'há 6 dia(s)' })
    expect(estadoPartida(undefined, 5).valor).toBe('—')
  })
})
