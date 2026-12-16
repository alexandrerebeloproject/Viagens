import { CRITERIOS, type CompareData } from '@/lib/schemas/compare'

const mk = (nome: string, notas: Partial<Record<string, number>>) => {
  const d: Record<string, unknown> = { nome, custoDiarioEstimado: { min: 80, max: 140, moeda: 'EUR' }, resumo: `Resumo ${nome}` }
  CRITERIOS.forEach((c) => { d[c.key] = { nota: notas[c.key] ?? 6, resumo: `${c.key} em ${nome}` } })
  return d
}

export const compareFixture = {
  destinos: [
    mk('Roma', { cultura: 10, atracoes: 9, praias: 2, custo: 5 }),
    mk('Lisboa', { praias: 7, custo: 7, seguranca: 9, clima: 9 }),
  ],
  rankings: {
    familias: [{ destino: 'Lisboa', justificacao: 'Segura e com praias.' }, { destino: 'Roma', justificacao: 'Muito a ver.' }],
    casais: [{ destino: 'Roma', justificacao: 'Romântica.' }, { destino: 'Lisboa', justificacao: 'Miradouros.' }],
    soloTravel: [{ destino: 'Lisboa', justificacao: 'Fácil.' }, { destino: 'Roma', justificacao: 'Animada.' }],
    aventura: [{ destino: 'Lisboa', justificacao: 'Surf.' }, { destino: 'Roma', justificacao: 'Urbana.' }],
    luxo: [{ destino: 'Roma', justificacao: 'Hotéis.' }, { destino: 'Lisboa', justificacao: 'Bom.' }],
    orcamentoReduzido: [{ destino: 'Lisboa', justificacao: 'Mais barata.' }, { destino: 'Roma', justificacao: 'Cara.' }],
  },
} as CompareData
