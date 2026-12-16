import type { Money } from './types'

/** Ponto médio de um intervalo de preços. */
export const midMoney = (m?: Pick<Money, 'min' | 'max'>): number | undefined => (m ? (m.min + m.max) / 2 : undefined)
