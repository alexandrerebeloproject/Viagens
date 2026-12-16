import type { Trip } from '../types'
import { numeroDeDias } from './itinerary'

export function budgetPrompt(trip: Trip): string {
  const pessoas = trip.perfil.adultos + trip.perfil.criancas
  const dias = numeroDeDias(trip)
  return `Atua como consultor financeiro de viagens. Estima quanto vai custar esta viagem a ${pessoas} pessoa(s) durante ${dias} dia(s), em ${trip.moeda}${trip.orcamentoTotal ? `; o orçamento do viajante é ${trip.orcamentoTotal} ${trip.moeda}` : ''}.
Cria DOIS cenários — "economico" e "intermedio" — para estas categorias: voos, hoteis, refeicoes, transportes (locais), entradas (atrações e atividades), seguros, compras. NÃO incluas imprevistos (a app calcula-os).
Cada valor é o TOTAL para todo o grupo (não por pessoa), em ${trip.moeda}, e deve ter um detalhe com a conta (ex.: "3 noites × 85 €") e uma base de cálculo. Usa os hotéis, transportes, experiências e itinerário já gerados para os valores; se uma categoria não se aplicar (ex.: sem voos), põe 0 e explica.
Indica os pressupostos (datas, nº de pessoas, câmbio, época), dicas concretas de poupança e, em sugestoesCorte, cortes concretos com a poupança estimada para o caso de o orçamento ser excedido.
Não inventes preços: usa intervalos reais das fontes e escolhe valores prudentes.`
}
