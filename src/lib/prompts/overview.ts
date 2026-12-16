import type { Trip } from '../types'
import { blocoPreferencias } from '../preferencias'

export function overviewPrompt(trip: Trip): string {
  const doc = trip.perfil.nacionalidade === 'PT'
    ? 'Para documentação e segurança consulta o "Portal das Comunidades / Conselhos aos Viajantes" do MNE português e a embaixada do destino.'
    : `Para documentação considera a nacionalidade ${trip.perfil.nacionalidade}.`
  return `Planeia a viagem de ${trip.origem} para ${trip.destino}. Pesquisa nas fontes indicadas e apresenta:
- Melhor época para visitar (e épocas a evitar) e duração recomendada.
- Documentação necessária (passaporte, vistos, vacinas, seguro). ${doc} Se não encontrares, marca como não disponível.
- Orçamento estimado total para as datas e perfil indicados, em 2 cenários (económico e intermédio) e por pessoa/dia, em ${trip.moeda}.
- Transporte recomendado para chegar e para circular no destino; hotéis, voos ou comboios recomendados (só nomes; o detalhe fica noutros módulos). Indica os códigos IATA dos aeroportos principais.
- 6 a 8 restaurantes recomendados (variados em preço e bairro).
- 6 a 8 atrações imperdíveis (tempo de visita, preço, se convém reservar com antecedência, dica para evitar filas, URL https da página oficial em siteOficial se a encontrares; nunca inventes).
- Experiências locais autênticas.
- Custos médios locais (refeição barata e média, café, água, transporte público, táxi, cerveja…).
- Dicas de segurança, dicas culturais (gorjetas, vestuário, horários, frases úteis) e erros mais frequentes dos turistas.
- Um resumo de itinerário por dias, otimizado por proximidade geográfica, adequado à duração recomendada.
Sinaliza armadilhas para turistas e alternativas mais económicas.${blocoPreferencias(trip, 'planeador')}`
}
