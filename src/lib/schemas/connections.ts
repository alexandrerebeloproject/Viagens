import { z } from 'zod'
import { MoneySchema } from './common'

export const MODOS_LIGACAO = ['aviao', 'comboio', 'autocarro', 'carro'] as const
export type ModoLigacao = (typeof MODOS_LIGACAO)[number]
const list = () => z.array(z.string()).default([])

export const ConnectionsSchema = z.object({
  pernas: z.array(z.object({
    de: z.string(), para: z.string(),
    iataDe: z.string().optional().describe('Aeroporto principal de partida'),
    iataPara: z.string().optional().describe('Aeroporto principal de chegada'),
    opcoes: z.array(z.object({
      modo: z.enum(MODOS_LIGACAO),
      disponivel: z.boolean(),
      duracaoHoras: z.number().describe('Duração PORTA A PORTA em horas (inclui ir/vir do aeroporto, check-in e segurança no avião; ir à estação no comboio)'),
      precoPorPessoa: MoneySchema,
      operadores: list().describe('Companhias e operadores (ex.: Trenitalia, Italo, Ryanair)'),
      vantagens: list(),
      desvantagens: list(),
      dica: z.string().optional(),
    })),
    maisBarata: z.enum(MODOS_LIGACAO),
    maisRapida: z.enum(MODOS_LIGACAO),
    recomendada: z.enum(MODOS_LIGACAO),
    porque: z.string().describe('Porque a recomendada é a melhor, pesando preço, tempo porta a porta, conforto e bagagem'),
    poupancaPorPessoa: z.number().optional().describe('Quanto se poupa por pessoa na mais barata face à mais cara, na moeda da viagem'),
  })),
  conselhoGeral: z.string().optional().describe('Resumo: combinação de transportes mais vantajosa para todo o roteiro'),
})
export type ConnectionsData = z.infer<typeof ConnectionsSchema>
