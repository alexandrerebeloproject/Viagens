import { z } from 'zod'
import type { MonthClimate } from '../apis/openMeteo'
import type { CountryInfo } from '../apis/restCountries'
import { MoneySchema } from './common'

const list = () => z.array(z.string()).default([])

export const OverviewSchema = z.object({
  pais: z.string().describe('Nome do país do destino, em inglês (ex.: Italy)'),
  iataOrigem: z.string().optional().describe('Código IATA do aeroporto principal de origem'),
  iataDestino: z.string().optional().describe('Código IATA do aeroporto principal do destino'),
  melhorEpoca: z.object({
    meses: z.array(z.string()).describe('Meses recomendados'),
    porque: z.string(),
    epocasEvitar: z.string().optional(),
  }),
  duracaoRecomendada: z.object({ dias: z.number(), justificacao: z.string() }),
  documentacao: z.object({
    disponivel: z.boolean().describe('false se não encontrado nas fontes'),
    itens: list().describe('Documentos necessários (passaporte, visto, seguro…)'),
    vistos: z.string().optional(),
    saude: z.string().optional().describe('Vacinas e cuidados de saúde'),
    fonte: z.string().optional(),
  }),
  orcamentoEstimado: z.object({
    economico: MoneySchema.describe('Total da viagem, cenário económico'),
    intermedio: MoneySchema.describe('Total da viagem, cenário intermédio'),
    porPessoaPorDia: MoneySchema,
  }),
  transporteRecomendado: z.object({ chegada: z.string(), local: z.string() }),
  recomendacoes: z.object({
    hoteis: list().describe('Nomes de hotéis recomendados (detalhe noutro módulo)'),
    voos: list(),
    comboios: list(),
  }),
  restaurantes: z.array(z.object({
    nome: z.string(), tipo: z.string(), precoMedio: MoneySchema.optional(), bairro: z.string().optional(), porqueIr: z.string(),
  })).default([]),
  atracoesImperdiveis: z.array(z.object({
    nome: z.string(), tempoVisita: z.string(), preco: MoneySchema.optional(),
    reservarAntecipado: z.boolean(), dica: z.string().optional(), bairro: z.string().optional(),
    siteOficial: z.string().optional().describe('URL https da página oficial, só se encontrado; não inventes'),
  })).default([]),
  experienciasLocais: list(),
  custosMedios: z.array(z.object({ item: z.string().describe('Ex.: refeição barata, café, água, bilhete de metro, táxi por km'), preco: MoneySchema })).default([]),
  dicasSeguranca: list(),
  dicasCulturais: list().describe('Gorjetas, vestuário, horários, frases úteis'),
  errosTuristas: list(),
  itinerarioResumo: z.array(z.object({ dia: z.number(), titulo: z.string(), destaques: list() })).default([]),
})
export type Overview = z.infer<typeof OverviewSchema>

export interface OverviewExtras {
  destino?: { lat: number; lon: number; nome: string }
  atracoes: { nome: string; lat: number; lon: number }[]
  clima: MonthClimate[]
  pais?: CountryInfo
  cambio?: { de: string; para: string; taxa: number }
}
export type OverviewData = Overview & { extras: OverviewExtras }
