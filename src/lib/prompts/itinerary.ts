import { daysBetween } from '../format'
import type { Trip } from '../types'

export function numeroDeDias(trip: Trip): number {
  const porDatas = daysBetween(trip.dataInicio, trip.dataFim)
  if (porDatas && porDatas > 0) return Math.min(porDatas, 21)
  const rec = (trip.modules.overview?.data as { duracaoRecomendada?: { dias?: number } } | undefined)?.duracaoRecomendada?.dias
  return rec && rec > 0 ? Math.min(Math.round(rec), 21) : 4
}

export function itineraryPrompt(trip: Trip): string {
  const n = numeroDeDias(trip)
  const ritmo = { calmo: '3 a 4 atividades por dia, com pausas longas', moderado: '4 a 5 atividades por dia', intenso: '5 a 7 atividades por dia' }[trip.perfil.ritmo]
  return `Atua como especialista em planeamento de viagens. Constrói o melhor itinerário possível de ${n} dia(s) em ${trip.destino}, usando a informação já gerada (atrações, hotéis, experiências e transportes). Em local.url põe o URL https da página oficial do monumento/atração apenas se o conheceres da informação anterior ou da pesquisa; nunca inventes.
Objetivos: MINIMIZAR tempo perdido, deslocações, filas e custos; MAXIMIZAR experiências, conforto, tempo útil e qualidade da viagem.
Regras:
- Escolhe um hotel base da lista de hotéis (ou o bairro ideal) e indica-o em hotelBase; o primeiro bloco de cada dia parte daí.
- Agrupa cada dia por zona/bairro (campo zona) para evitar zigue-zagues; ordena os locais de forma a percorrer o caminho mais curto.
- Atrações com filas: primeiras horas do dia ou com bilhete antecipado (marca reservaNecessaria e escreve a dica de fila).
- Respeita dias e horários de fecho (ex.: museus que fecham à segunda) e não marques locais fechados.
- Horas realistas em formato 24h HH:MM, durações em minutos e deslocação entre blocos (modo, minutos, custo). Inclui pausa para almoço e jantar.
- Ritmo ${trip.perfil.ritmo}: ${ritmo}.${trip.perfil.mobilidadeReduzida ? ' Mobilidade reduzida: evita escadarias e longas caminhadas.' : ''}${trip.perfil.criancas ? ' Há crianças: inclui pausas e atividades adequadas.' : ''}
- Para cada dia: tema, restaurantes sugeridos para almoço e jantar perto da zona do dia, sugestões de fotografia (local, melhor hora do dia, dica), custo total estimado do dia por pessoa em ${trip.moeda} e um plano alternativo para mau tempo.
- O primeiro dia deve ter em conta a chegada e o último a partida.`
}
