import { db, newId, patchTrip } from './db'
import { pernas } from './roteiro'
import type { ConnectionsData } from './schemas/connections'
import { dataDoDia } from './itineraryView'
import { escolhasDe, totalEscolha } from './escolhas'
import type { Escolha, Ficheiro, ItemPlano, PlanoFinal, Trip } from './types'

export function itemDeEscolha(trip: Trip, e: Escolha): ItemPlano {
  return {
    id: newId(), escolhaId: e.id, categoria: e.categoria, titulo: e.nome,
    data: e.dia != null ? dataDoDia(trip.dataInicio, e.dia) : e.categoria === 'hotel' ? trip.dataInicio : undefined,
    preco: totalEscolha(e, trip), moeda: e.moeda, link: e.link, notas: e.notas, reservado: e.reservado,
  }
}

/** Escolhas ainda não copiadas para o plano final. */
export const escolhasNovas = (trip: Trip): Escolha[] => {
  const ja = new Set((trip.planoFinal?.itens ?? []).map((i) => i.escolhaId))
  return escolhasDe(trip).filter((e) => !ja.has(e.id))
}

/**
 * «Concluir plano»: copia as escolhas para o plano final. Se já existir, só ACRESCENTA as novas
 * (o que já estava, incluindo edições manuais, nunca é tocado).
 */
export const concluirPlano = (tripId: string) => patchTrip(tripId, (t) => {
  const agora = new Date().toISOString()
  const atual: PlanoFinal = t.planoFinal ?? { concluidoEm: agora, atualizadoEm: agora, itens: [], notas: '' }
  return { planoFinal: { ...atual, atualizadoEm: agora, itens: [...atual.itens, ...escolhasNovas(t).map((e) => itemDeEscolha(t, e))] } }
})

export const editarPlano = (tripId: string, fn: (p: PlanoFinal) => PlanoFinal) => patchTrip(tripId, (t) => {
  if (!t.planoFinal) return {}
  return { planoFinal: { ...fn(t.planoFinal), atualizadoEm: new Date().toISOString() } }
})

export const novoItem = (p: Partial<ItemPlano> & { titulo: string }): ItemPlano => ({ id: newId(), categoria: 'outro', reservado: false, ...p })

/** Agrupa por data (ordenado); itens sem data ficam no fim. */
export function agruparPorDia(itens: ItemPlano[]): { data?: string; itens: ItemPlano[] }[] {
  const m = new Map<string, ItemPlano[]>()
  for (const i of itens) m.set(i.data ?? '', [...(m.get(i.data ?? '') ?? []), i])
  return [...m.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
    .map(([data, l]) => ({ data: data || undefined, itens: l.sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99')) }))
}

export const tamanhoLegivel = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

export const novoFicheiro = (tripId: string, f: File, itemId?: string): Ficheiro =>
  ({ id: newId(), tripId, itemId, nome: f.name, tipo: f.type, tamanho: f.size, blob: f, criadoEm: new Date().toISOString() })

const MODO: Record<string, string> = { aviao: 'Avião', comboio: 'Comboio', autocarro: 'Autocarro', carro: 'Carro' }

/** Itens candidatos de um roteiro: escolhas de cada cidade + ligações recomendadas entre cidades. */
export async function candidatosRoteiro(pai: Trip): Promise<ItemPlano[]> {
  const itens: ItemPlano[] = []
  const con = pai.modules.connections?.data as ConnectionsData | undefined
  for (const [i, p] of pernas(pai).entries()) {
    const l = con?.pernas.find((x) => x.de === p.de && x.para === p.para) ?? con?.pernas[i]
    const o = l?.opcoes.find((x) => x.modo === l.recomendada)
    const pessoas = Math.max(1, pai.perfil.adultos + pai.perfil.criancas)
    itens.push({
      id: newId(), escolhaId: `perna:${p.de}>${p.para}:${p.dia}`, categoria: 'transporte', cidade: `${p.de} → ${p.para}`,
      titulo: `${p.de} → ${p.para}${l ? ` (${MODO[l.recomendada] ?? l.recomendada})` : ''}`, data: p.data,
      preco: o ? Math.round(((o.precoPorPessoa.min + o.precoPorPessoa.max) / 2) * pessoas) : undefined, moeda: o?.precoPorPessoa.moeda ?? pai.moeda, reservado: false,
      notas: o ? `${o.duracaoHoras.toFixed(1)} h porta a porta · ${o.operadores.join(', ')}` : undefined,
    })
  }
  for (const e of pai.etapas ?? []) {
    const f = await db.trips.get(e.tripId)
    if (!f) continue
    for (const c of escolhasDe(f)) itens.push({ ...itemDeEscolha(f, c), cidade: e.cidade })
  }
  return itens
}

export const novosDoRoteiro = async (pai: Trip) => {
  const ja = new Set((pai.planoFinal?.itens ?? []).map((i) => i.escolhaId))
  return (await candidatosRoteiro(pai)).filter((i) => !ja.has(i.escolhaId))
}

/** «Concluir plano» do roteiro: junta as cidades e as ligações num só plano; ao repetir só acrescenta o que é novo. */
export async function concluirRoteiro(paiId: string) {
  const pai = await db.trips.get(paiId)
  if (!pai) throw new Error('Roteiro não encontrado.')
  const novos = await novosDoRoteiro(pai)
  await patchTrip(paiId, (t) => {
    const agora = new Date().toISOString()
    const atual: PlanoFinal = t.planoFinal ?? { concluidoEm: agora, atualizadoEm: agora, itens: [], notas: '' }
    const ja = new Set(atual.itens.map((i) => i.escolhaId))
    return { planoFinal: { ...atual, atualizadoEm: agora, itens: [...atual.itens, ...novos.filter((i) => !ja.has(i.escolhaId))] } }
  })
}
