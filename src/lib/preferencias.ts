import type { Trip } from './types'

export type PaginaPref = 'planeador' | 'hoteis'

export const SUGESTOES: Record<PaginaPref, string[]> = {
  hoteis: ['Perto do centro histórico', 'Perto do aeroporto', 'Perto da estação de comboio', 'Perto do metro', 'Zona tranquila', 'Zona com vida noturna', 'Perto da praia', 'Com pequeno-almoço incluído', 'Com estacionamento'],
  planeador: ['Perto do centro histórico', 'Evitar zonas muito turísticas', 'Tudo acessível a pé', 'Perto de transportes públicos', 'Perto do aeroporto', 'Perto da estação de comboio', 'Evitar deslocações longas'],
}

export interface Preferencias { escolhas: string[]; nota?: string }

export const preferenciasDe = (trip: Trip, pagina: PaginaPref): Preferencias => trip.preferenciasBusca?.[pagina] ?? { escolhas: [] }

export const temPreferencias = (p: Preferencias) => p.escolhas.length > 0 || !!p.nota?.trim()

/** Bloco de texto para acrescentar ao prompt (vazio se não houver preferências). */
export function blocoPreferencias(trip: Trip, pagina: PaginaPref): string {
  const p = preferenciasDe(trip, pagina)
  if (!temPreferencias(p)) return ''
  const itens = [...p.escolhas, ...(p.nota?.trim() ? [p.nota.trim()] : [])]
  return `\nPreferências de pesquisa do utilizador (OBRIGATÓRIAS: restringe as recomendações a opções que as cumpram; descarta as que não cumprem e indica, para cada opção, como cumpre cada preferência, por exemplo a distância): ${itens.join('; ')}.`
}
