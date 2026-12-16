import type { Trip } from '../types'

export function conciergePrompt(trip: Trip): string {
  return `Atua como concierge pessoal de viagens. Prepara tudo o que falta para a viagem ${trip.origem} → ${trip.destino}${trip.dataInicio ? ` (${trip.dataInicio} a ${trip.dataFim ?? '?'})` : ''}, usando a informação já gerada.
Inclui: alternativas para mau tempo por dia do itinerário; checklist (documentos, saúde, bagagem adaptada ao clima, reservas com prazo, dinheiro e cartões, tecnologia/eSIM, seguro); documentos a tratar e com que antecedência; riscos (probabilidade e impacto: baixa/media/alta, com mitigação); planos alternativos para atraso ou cancelamento de voo, greve, perda de bagagem, doença, mau tempo e overbooking de hotel (o que fazer, direitos do passageiro, ex.: Regulamento UE 261/2004, e contactos); contactos úteis (emergência local, embaixada ou consulado de Portugal, hospitais); e reservas sugeridas (tipo, descrição, quando reservar e link) para o que convém reservar com antecedência.
Usa apenas números de telefone e contactos que encontres nas fontes; nunca inventes.`
}
