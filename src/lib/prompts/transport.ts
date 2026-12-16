import type { Trip } from '../types'

export function transportPrompt(trip: Trip): string {
  return `Atua como especialista em mobilidade. Analisa as opções de transporte para a viagem ${trip.origem} → ${trip.destino}.
Separa "chegada" (origem → destino) de "local" (deslocações dentro do destino) e compara: avião, comboio, metro, autocarro, táxi, Uber, aluguer de automóvel e caminhada. Marca como indisponível o que não existir (ex.: comboio entre ilhas).
Para cada opção: preço médio em ${trip.moeda} (intervalo), tempo típico, vantagens, desvantagens, conforto (1-5), segurança (1-5), sustentabilidade (1-5, com CO2 estimado por pessoa quando possível), operadores e dicas.
Inclui: passes turísticos ou bilhetes combinados e quando compensam; como ir do aeroporto ao centro (modo, tempo, preço); e uma recomendação da melhor opção para cada situação (aeroporto→hotel de noite, dia de chuva, família com bagagem, orçamento mínimo, conforto máximo, dia com muitas atrações). Para cada passe e cada transfer do aeroporto, indica em siteOficial o URL https da página oficial de compra, apenas se o encontrares na pesquisa (nunca inventes; omite se não tiveres certeza). Indica os códigos IATA dos aeroportos principais.
Pesquisa em Skyscanner, Google Flights, Trainline, Omio, Rome2Rio e nos operadores locais.`
}
