import type { Trip } from './types'

export interface TempoResumo { tMin: number; tMax: number; diasChuva: number; fonte: 'previsao' | 'clima' }

/** Sugestões de bagagem por regras simples (tempo, duração, perfil). Não gasta quota. */
export function sugerirBagagem(trip: Trip, tempo: TempoResumo | undefined, dias: number): string[] {
  const s: string[] = ['Documento de identificação / passaporte', 'Carregador do telemóvel e power bank', 'Cartão de crédito e algum dinheiro local']
  if (tempo) {
    if (tempo.tMin < 5) s.push('Casaco quente, gorro e luvas', 'Roupa térmica')
    else if (tempo.tMin < 12) s.push('Casaco ou blusão', 'Camisola de malha')
    if (tempo.tMax >= 25) s.push('Protetor solar', 'Óculos de sol e chapéu', 'Garrafa de água reutilizável')
    if (tempo.tMax >= 30) s.push('Roupa leve e respirável')
    if (tempo.diasChuva > 0) s.push('Guarda-chuva compacto ou impermeável', 'Calçado que aguente chuva')
  }
  s.push('Calçado confortável para caminhar')
  if (dias > 5) s.push('Saco para roupa suja / detergente de viagem')
  if (trip.perfil.criancas > 0) s.push('Snacks e entretenimento para as crianças', 'Medicamentos infantis básicos')
  if (trip.perfil.interesses.includes('Praia')) s.push('Fato de banho e toalha de praia')
  if (trip.perfil.interesses.includes('Natureza') || trip.perfil.interesses.includes('Aventura')) s.push('Mochila de dia e repelente de insetos')
  if (trip.perfil.mobilidadeReduzida) s.push('Receitas e documentação de apoio à mobilidade')
  s.push('Adaptador de tomada (confirma o tipo no Planeador)', 'Medicamentos habituais')
  return [...new Set(s)]
}
