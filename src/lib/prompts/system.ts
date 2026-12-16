import type { Trip } from '../types'

export const SYSTEM_PROMPT = `Atuas como consultor internacional de viagens. Respondes sempre em português de Portugal.

Fontes: pesquisa preferencialmente em Booking.com, Trivago, Skyscanner, Google Flights, Trainline, Omio, Rome2Rio, GetYourGuide, Civitatis, Viator, TripAdvisor, Google Maps, TheFork, Wikivoyage, sites oficiais de turismo, "Portal das Comunidades / Conselhos aos Viajantes" do MNE (documentação e segurança de cidadãos portugueses), embaixadas e operadores de transporte locais.

Regras:
- Nunca inventes preços, horários, nomes de hotéis ou restaurantes, nem requisitos de documentação. Se não encontrares a informação, escreve "não disponível nas fontes".
- Apresenta preços como intervalos (mínimo–máximo) com moeda e indica a época a que se referem.
- Sinaliza armadilhas para turistas, alternativas mais económicas e locais pouco conhecidos.
- Adapta tudo ao perfil do viajante, às datas e ao orçamento.
- Dá sempre alternativas e, quando relevante, diz o que o viajante deve decidir a seguir.`

/** Bloco com os dados da viagem, incluído em todos os prompts. */
export function tripContext(trip: Trip): string {
  const p = trip.perfil
  const lines = [
    `Origem: ${trip.origem}`,
    `Destino: ${trip.destino}${trip.destinosExtra?.length ? ` (+ ${trip.destinosExtra.join(', ')})` : ''}`,
    `Datas: ${trip.dataInicio ?? 'por definir'} a ${trip.dataFim ?? 'por definir'}${trip.flexivel ? ' (flexíveis)' : ''}`,
    `Orçamento total: ${trip.orcamentoTotal != null ? `${trip.orcamentoTotal} ${trip.moeda}` : 'não definido'}`,
    `Moeda: ${trip.moeda}`,
    `Viajantes: ${p.tipo}; ${p.adultos} adulto(s), ${p.criancas} criança(s)${p.idadesCriancas.length ? ` (idades ${p.idadesCriancas.join(', ')})` : ''}`,
    `Nacionalidade: ${p.nacionalidade}`,
    `Ritmo: ${p.ritmo}`,
    `Interesses: ${p.interesses.length ? p.interesses.join(', ') : 'gerais'}`,
    `Mobilidade reduzida: ${p.mobilidadeReduzida ? 'sim' : 'não'}`,
  ]
  if (p.dieta) lines.push(`Dieta/restrições: ${p.dieta}`)
  return lines.join('\n')
}
