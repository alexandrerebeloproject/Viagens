import type { Progresso } from './orchestrator'

/** Quantos passos ainda não têm resultado (pendentes ou falhados). */
export const modulosEmFalta = (p: Progresso): number => Object.values(p).filter((x) => x.estado === 'pendente' || x.estado === 'erro').length
