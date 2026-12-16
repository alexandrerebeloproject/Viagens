import type { TransportData } from './schemas/transport'

type Opcao = TransportData['opcoes'][number]

export const MODO_LABEL: Record<Opcao['modo'], string> = {
  aviao: 'Avião', comboio: 'Comboio', metro: 'Metro', autocarro: 'Autocarro',
  taxi: 'Táxi', uber: 'Uber', aluguer_carro: 'Aluguer de automóvel', caminhada: 'Caminhada',
}

export function filterOpcoes(opcoes: Opcao[], ambito: 'chegada' | 'local', soDisponiveis = true): Opcao[] {
  return opcoes.filter((o) => o.ambito === ambito && (!soDisponiveis || o.disponivel))
}

/** Média simples de conforto, segurança e sustentabilidade (1-5). */
export function scoreGlobal(o: Pick<Opcao, 'conforto' | 'seguranca' | 'sustentabilidade'>): number {
  return Math.round(((o.conforto + o.seguranca + o.sustentabilidade) / 3) * 10) / 10
}
