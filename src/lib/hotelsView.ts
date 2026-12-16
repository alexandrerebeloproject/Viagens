import { midMoney } from './money'
import type { Hotel } from './schemas/hotels'

export type HotelSort = 'preco' | 'avaliacao' | 'qualidadePreco' | 'categoria'

const nota10 = (h: Hotel) => (h.avaliacao ? (h.avaliacao.nota / (h.avaliacao.escala || 10)) * 10 : -1)
const preco = (h: Hotel) => midMoney(h.precoMedioNoite) ?? Infinity

export function sortHotels(hoteis: Hotel[], by: HotelSort): Hotel[] {
  const copy = [...hoteis]
  switch (by) {
    case 'preco': return copy.sort((a, b) => preco(a) - preco(b))
    case 'avaliacao': return copy.sort((a, b) => nota10(b) - nota10(a))
    case 'qualidadePreco': return copy.sort((a, b) => b.relacaoQualidadePreco - a.relacaoQualidadePreco)
    case 'categoria': return copy.sort((a, b) => b.categoria - a.categoria)
  }
}

export function filterByMaxPrice(hoteis: Hotel[], max?: number): Hotel[] {
  return max == null || Number.isNaN(max) ? hoteis : hoteis.filter((h) => preco(h) <= max)
}

/** Procura o hotel de um ranking pelo nome (tolerante a maiúsculas e espaços). */
export function findHotel(hoteis: Hotel[], nome: string): Hotel | undefined {
  const n = nome.trim().toLowerCase()
  return hoteis.find((h) => h.nome.trim().toLowerCase() === n) ?? hoteis.find((h) => h.nome.toLowerCase().includes(n) || n.includes(h.nome.toLowerCase()))
}
