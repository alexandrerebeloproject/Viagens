import { midMoney } from './money'
import { activityLinks, getYourGuideUrl, type DeepLink } from './deeplinks'
import { formatHora, ordenarBlocos, proximaHoraLivre } from './itineraryView'
import type { Categoria, Experience, ExperiencesData } from './schemas/experiences'
import type { ItineraryData } from './schemas/itinerary'

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  natureza: 'Natureza', gastronomia: 'Gastronomia', cultura: 'Cultura', aventura: 'Aventura', historia: 'História',
  vida_noturna: 'Vida noturna', compras: 'Compras', bem_estar: 'Bem-estar', familia: 'Atividades familiares',
}

export const isGratis = (e: Pick<Experience, 'preco'>) => (midMoney(e.preco) ?? 0) === 0

/** Índice de valor = pontuação / ln(preço médio + 10). Mais alto = melhor relação preço/experiência. */
export function valueIndex(e: Pick<Experience, 'pontuacaoExperiencia' | 'preco'>): number {
  const preco = Math.max(0, midMoney(e.preco) ?? 0)
  return Math.round((e.pontuacaoExperiencia / Math.log(preco + 10)) * 100) / 100
}

export function sortByValue<T extends Pick<Experience, 'pontuacaoExperiencia' | 'preco'>>(list: T[]): T[] {
  return [...list].sort((a, b) => valueIndex(b) - valueIndex(a))
}

export function topValue(d: ExperiencesData, n = 5): { exp: Experience; indice: number; motivo?: string }[] {
  const motivos = new Map(d.melhorRelacaoPrecoExperiencia.map((m) => [m.nome.trim().toLowerCase(), m.motivo]))
  return sortByValue(d.experiencias).slice(0, n).map((exp) => ({ exp, indice: valueIndex(exp), motivo: motivos.get(exp.nome.trim().toLowerCase()) }))
}

export function groupByCategoria(list: Experience[]): Partial<Record<Categoria, Experience[]>> {
  const out: Partial<Record<Categoria, Experience[]>> = {}
  for (const e of sortByValue(list)) (out[e.categoria] ??= []).push(e)
  return out
}

/** "2h", "1h30", "90 min", "2 horas", "2-3 h" → minutos (por omissão 90). */
export function parseDuracaoMin(s: string): number {
  const t = s.toLowerCase().replace(',', '.')
  const range = /(\d+(?:\.\d+)?)\s*[-–a]\s*(\d+(?:\.\d+)?)\s*h/.exec(t)
  if (range) return Math.round(((Number(range[1]) + Number(range[2])) / 2) * 60)
  const hm = /(\d+(?:\.\d+)?)\s*(?:h|hora|horas)\s*(\d{1,2})?/.exec(t)
  if (hm) return Math.round(Number(hm[1]) * 60 + (hm[2] ? Number(hm[2]) : 0))
  const min = /(\d+)\s*(?:min|minutos)/.exec(t)
  if (min) return Number(min[1])
  return 90
}

export function linksDaExperiencia(e: Experience, destino: string): DeepLink[] {
  return activityLinks(`${e.nome} ${destino}`)
}

/** Insere uma experiência como bloco no dia indicado (sem alterar o original). */
export function addToItinerary(it: ItineraryData, diaNumero: number, e: Experience, destino: string, hora?: string): ItineraryData {
  const reserva = !/sem reserva|n[ãa]o (é )?(preciso|necess)/i.test(e.ondeReservar)
  const dias = it.dias.map((d) => {
    if (d.numero !== diaNumero) return d
    const inicio = hora ?? proximaHoraLivre(d)
    const novo = ordenarBlocos({
      ...d,
      blocos: [...d.blocos, {
        hora: inicio.length === 4 ? `0${inicio}` : inicio,
        atividade: e.nome,
        local: e.local,
        duracaoMin: parseDuracaoMin(e.duracao),
        deslocacaoAnterior: { modo: 'a pé', minutos: 0 },
        custo: e.preco,
        reservaNecessaria: reserva,
        linkReserva: reserva ? getYourGuideUrl(`${e.nome} ${destino}`) : undefined,
      }],
    })
    return novo
  })
  return { ...it, dias }
}

export { formatHora }
