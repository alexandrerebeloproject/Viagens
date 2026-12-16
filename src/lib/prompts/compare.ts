import type { CompareInput } from '../llm/runCompare'

export function comparePrompt(i: CompareInput): string {
  return `Compara estes destinos para uma viagem: ${i.destinos.join(' | ')}.
Contexto: mês ${i.mes}, duração ${i.dias} dia(s), saindo de ${i.origem}, ${i.pessoas} pessoa(s) (${i.perfil}), ${i.orcamento ? `orçamento ${i.orcamento} ${i.moeda}` : 'sem orçamento definido'}; moeda ${i.moeda}.
Para CADA destino dá uma nota de 1 a 10 e um resumo factual (com base em fontes) a: clima (no mês indicado), segurança, custo (10 = muito barato), gastronomia, transportes, hotéis, atrações, facilidade de deslocação, vida noturna, praias, cultura e compras. Estima também o custo diário por pessoa em ${i.moeda} (alojamento, refeições, transportes locais, atividades) como intervalo.
Cria rankings completos (todos os destinos, do melhor para o pior, com justificação) para: famílias, casais, viajantes a solo, aventura, luxo e orçamento reduzido.
Usa os nomes dos destinos exatamente como indicados. Sê comparativo e usa a mesma escala em todos; não inventes preços nem dados.`
}
