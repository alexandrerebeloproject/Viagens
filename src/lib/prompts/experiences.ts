import type { Trip } from '../types'

export function experiencesPrompt(trip: Trip): string {
  return `Atua como especialista em turismo de experiência. Identifica experiências diferenciadoras em ${trip.destino} (e arredores a menos de 1h30), para este perfil de viajante. Pesquisa em GetYourGuide, Civitatis, Viator, TripAdvisor, Wikivoyage e guias locais.
Organiza por categoria: natureza, gastronomia, cultura, aventura, história, vida noturna, compras, bem-estar e atividades familiares (inclui pelo menos 2 em cada categoria quando existirem; omite as que não se aplicam ao perfil, ex.: vida noturna para famílias com crianças pequenas).
Para cada experiência: descrição curta, preço por pessoa em ${trip.moeda} (intervalo; 0 se gratuita), duração, local (nome e bairro), onde reservar (site ou "sem reserva"), URL https da página oficial do local em local.url apenas se a encontrares (nunca inventes), pontuação de 1 a 10 pela autenticidade e impacto, e se é uma joia pouco conhecida dos turistas.
Evita armadilhas para turistas e indica alternativas mais baratas. Depois indica as 5 com melhor relação entre preço e experiência, com o motivo.
Não incluas atrações genéricas já óbvias (monumentos principais) a menos que haja uma forma especial de as viver (ex.: visita privada, horário especial).`
}
