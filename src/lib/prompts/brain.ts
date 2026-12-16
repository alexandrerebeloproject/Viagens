import type { Trip } from '../types'

export function brainPrompt(trip: Trip): string {
  return `Atua como segundo cérebro da viagem a ${trip.destino}: analisa TODA a informação já gerada (planeador, hotéis, transportes, experiências, itinerário, orçamento e concierge) e encontra o que o viajante não vê sozinho.
Procura sobretudo:
- relações entre hotéis e atrações (ex.: "o hotel X fica a 40 min das 4 atrações principais; o bairro Y poupa 2 h por dia");
- transportes versus horários (último metro, comboios, dias de greve ou fecho);
- conflitos no itinerário (museu fechado nesse dia, horários que não batem, dias demasiado cheios);
- alternativas mais baratas e armadilhas para turistas;
- locais escondidos que encaixam no perfil;
- decisões que o viajante ainda tem de tomar.
Cada insight: tipo (poupanca, armadilha, alternativa, local_escondido, conflito ou decisao), título curto, texto concreto com números tirados dos dados, uma ação sugerida e a página da app a que se aplica. Dá sempre uma alternativa e não repitas o que já está óbvio nos módulos. Entre 6 e 12 insights.
Não inventes factos: se precisares de confirmar horários ou preços, pesquisa nas fontes.`
}
