import { pernas } from '../roteiro'
import type { Trip } from '../types'

export function connectionsPrompt(trip: Trip): string {
  const lista = pernas(trip).map((p, i) => `${i + 1}. ${p.de} → ${p.para}${p.data ? ` (dia ${p.dia}, ${p.data})` : ` (dia ${p.dia})`}`).join('\n')
  const pessoas = trip.perfil.adultos + trip.perfil.criancas
  return `Atua como especialista em mobilidade na Europa. O viajante faz um roteiro com várias cidades (${pessoas} pessoa(s)). Para CADA uma das deslocações seguintes compara avião, comboio e, se fizer sentido, autocarro e aluguer de carro:
${lista}
Para cada opção indica: se existe (disponivel), duração PORTA A PORTA em horas (no avião inclui ir ao aeroporto, check-in/segurança e chegada ao centro; no comboio inclui ir à estação e chegar ao centro), preço por pessoa em ${trip.moeda} (intervalo; considera reservar com antecedência vs. à última hora), operadores, vantagens, desvantagens (bagagem, conforto, atrasos, estações/aeroportos distantes) e uma dica.
Depois indica qual é a mais barata, a mais rápida e a RECOMENDADA, pesando preço, tempo real porta a porta, conforto e bagagem, e explica porquê. Se o comboio demorar mais mas for muito mais barato (ou o avião só for mais rápido no papel), diz-o claramente e calcula a poupança por pessoa. Indica os códigos IATA quando houver voos.
Termina com um conselho geral para o roteiro todo. Pesquisa em Trainline, Omio, Trenitalia, Italo, Skyscanner, Google Flights, Rome2Rio. Não inventes preços nem ligações que não existam.`
}
