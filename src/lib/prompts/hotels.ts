import type { Trip } from '../types'
import { blocoPreferencias } from '../preferencias'

export function hotelsPrompt(trip: Trip): string {
  const noites = trip.dataInicio && trip.dataFim
    ? Math.max(1, Math.round((new Date(trip.dataFim).getTime() - new Date(trip.dataInicio).getTime()) / 86400000))
    : undefined
  return `Atua como consultor especializado em alojamento. Recomenda 8 a 12 hotéis em ${trip.destino}${noites ? ` para ${noites} noite(s)` : ''}, variados em preço e zona, privilegiando os melhores bairros para este perfil. Pesquisa em Booking.com, Trivago, Google Hotels e TripAdvisor.
Para cada hotel: localização (nome do bairro e morada), categoria (estrelas), preço médio por noite em ${trip.moeda} (intervalo), tipo (hotel, apartamento, hostel, guesthouse ou resort), avaliação (nota, escala, fonte e nº de avaliações), se o pequeno-almoço costuma estar incluído, se há tarifas com cancelamento gratuito, vantagens, desvantagens, atrações próximas (com distância aproximada), acesso a transportes, perfil ideal e relação qualidade/preço (1 a 10).
Descreve também os melhores bairros onde ficar (perfil, prós, contras) e cria rankings (apenas com hotéis desta lista): por avaliações, melhor preço, famílias e casais, cada um com o motivo.
Só inclui hotéis que encontres nas fontes; não inventes nomes nem preços.${blocoPreferencias(trip, 'hoteis')}`
}
