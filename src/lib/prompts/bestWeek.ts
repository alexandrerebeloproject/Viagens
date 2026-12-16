import type { BestWeekInput } from '../bestWeek'
import { datasCandidatas } from '../bestWeek'

export function bestWeekPrompt(i: BestWeekInput): string {
  const datas = datasCandidatas(i)
  return `Atua como analista de preços de viagens. Quero descobrir a data mais barata, no total, para ir de ${i.origem} a ${i.destino} durante ${i.dias} dia(s) (${i.dias - 1} noite(s)), a ${i.pessoas} pessoa(s) (${i.perfil}), dentro da janela ${i.janelaInicio} a ${i.janelaFim}. Moeda: ${i.moeda}.
Datas de partida candidatas (usa-as exatamente, uma entrada por data): ${datas.join(', ')}.
Para CADA data estima, como intervalo (mínimo–máximo) em ${i.moeda} e para TODO o grupo: (1) voos ida e volta, (2) alojamento total da estadia, (3) restantes custos (refeições, transportes locais, atividades). Pesquisa: padrões de preços de voos por data e dia da semana, feriados e férias escolares na origem e no destino, eventos, feiras, festivais e congressos que encarecem hotéis, época alta/baixa e meteorologia típica.
Em "fatores" indica, para cada data, o que a torna mais cara ou mais barata (curto e concreto). Não inventes preços exatos: usa intervalos realistas das fontes e deixa claro o que são estimativas nos pressupostos. Dá também dicas para poupar mais (ex.: dia da semana da partida).`
}
