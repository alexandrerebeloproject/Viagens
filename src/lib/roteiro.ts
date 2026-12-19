import { dataDoDia } from './itineraryView'
import { createTripObject, db, newId, saveTrip } from './db'
import { total } from './budget'
import type { BudgetData } from './schemas/budget'
import type { ConnectionsData } from './schemas/connections'
import type { Etapa, Trip } from './types'

export type EtapaForm = Pick<Etapa, 'id' | 'cidade' | 'diaInicio' | 'diaFim'>
export const novaEtapaForm = (anterior?: EtapaForm): EtapaForm =>
  ({ id: newId(), cidade: '', diaInicio: anterior ? anterior.diaFim : 1, diaFim: (anterior ? anterior.diaFim : 1) + 2 })

export const ehRoteiro = (t: Trip): boolean => !!t.etapas?.length
export const destinoDoRoteiro = (cidades: string[]) => cidades.map((c) => c.trim()).filter(Boolean).join(' → ')
export const noitesEtapa = (e: Pick<Etapa, 'diaInicio' | 'diaFim'>) => Math.max(0, e.diaFim - e.diaInicio)

/** Erros de validação das etapas (vazio = válido). `totalDias` = duração do roteiro em dias. */
export function validarEtapas(etapas: EtapaForm[], totalDias: number): string {
  if (etapas.length < 2) return 'Junta pelo menos duas cidades (para uma só cidade usa «Nova viagem» simples).'
  for (const e of etapas) {
    if (!e.cidade.trim()) return 'Falta o nome de uma cidade.'
    if (!Number.isInteger(e.diaInicio) || !Number.isInteger(e.diaFim) || e.diaInicio < 1) return `Dias inválidos em ${e.cidade}.`
    if (e.diaFim < e.diaInicio) return `Em ${e.cidade}, o último dia é anterior ao primeiro.`
    if (e.diaFim > totalDias) return `${e.cidade} acaba no dia ${e.diaFim}, mas a viagem só tem ${totalDias} dia(s).`
  }
  if (etapas[0].diaInicio !== 1) return 'A primeira cidade tem de começar no dia 1.'
  for (let i = 1; i < etapas.length; i++) {
    const a = etapas[i - 1], b = etapas[i]
    if (b.diaInicio !== a.diaFim && b.diaInicio !== a.diaFim + 1) return `${b.cidade} deve começar no dia ${a.diaFim} (dia de viagem) ou ${a.diaFim + 1}, logo a seguir a ${a.cidade}.`
  }
  if (etapas[etapas.length - 1].diaFim !== totalDias) return `A última cidade deve acabar no dia ${totalDias} (último dia da viagem).`
  return ''
}

export interface Perna { de: string; para: string; dia: number; data?: string }
/** Deslocações entre cidades (e a ida/regresso à origem). */
export function pernas(t: Trip): Perna[] {
  const et = t.etapas ?? []
  if (!et.length) return []
  const r: Perna[] = [{ de: t.origem, para: et[0].cidade, dia: et[0].diaInicio, data: dataDoDia(t.dataInicio, et[0].diaInicio) }]
  for (let i = 1; i < et.length; i++) r.push({ de: et[i - 1].cidade, para: et[i].cidade, dia: et[i].diaInicio, data: dataDoDia(t.dataInicio, et[i].diaInicio) })
  if (t.regresso) { const u = et[et.length - 1]; r.push({ de: u.cidade, para: t.origem, dia: u.diaFim, data: dataDoDia(t.dataInicio, u.diaFim) }) }
  return r
}

export interface DadosRoteiro {
  titulo: string; origem: string; dataInicio?: string; dataFim?: string; flexivel: boolean
  orcamentoTotal?: number; moeda: string; perfil: Trip['perfil']; regresso: boolean
}

/** Cria ou atualiza o roteiro e as suas viagens-filhas (uma por cidade) para ficarem coerentes. */
export async function guardarRoteiro(dados: DadosRoteiro, etapas: EtapaForm[], existente?: Trip): Promise<Trip> {
  const cidades = etapas.map((e) => e.cidade.trim())
  const pai0 = existente ?? createTripObject({ origem: dados.origem, destino: destinoDoRoteiro(cidades), perfil: dados.perfil })
  const antigas = new Map((existente?.etapas ?? []).map((e) => [e.id, e]))
  const etapasFinal: Etapa[] = etapas.map((e) => ({ id: e.id, cidade: e.cidade.trim(), diaInicio: e.diaInicio, diaFim: e.diaFim, tripId: antigas.get(e.id)?.tripId ?? newId() }))
  const pai: Trip = {
    ...pai0, ...dados, titulo: dados.titulo.trim() || `Roteiro ${destinoDoRoteiro(cidades)}`, origem: dados.origem.trim(),
    destino: destinoDoRoteiro(cidades), etapas: etapasFinal,
  }
  await db.transaction('rw', [db.trips, db.chats, db.ficheiros, db.capas], async () => {
    await saveTrip(pai)
    for (const [i, e] of etapasFinal.entries()) {
      const filhaAtual = await db.trips.get(e.tripId)
      const base = filhaAtual ?? createTripObject({ origem: '', destino: e.cidade, perfil: dados.perfil })
      await db.trips.put({
        ...base, id: e.tripId, filhaDe: pai.id, titulo: `${pai.titulo} · ${e.cidade}`,
        origem: i === 0 ? pai.origem : etapasFinal[i - 1].cidade, destino: e.cidade,
        dataInicio: dataDoDia(dados.dataInicio, e.diaInicio), dataFim: dataDoDia(dados.dataInicio, e.diaFim),
        flexivel: dados.flexivel, moeda: dados.moeda, perfil: dados.perfil, updatedAt: new Date().toISOString(),
      })
    }
    // cidades retiradas do roteiro
    for (const f of await db.trips.filter((t) => t.filhaDe === pai.id && !etapasFinal.some((e) => e.tripId === t.id)).toArray()) {
      await db.trips.delete(f.id); await db.capas.delete(f.id); await db.ficheiros.where('tripId').equals(f.id).delete(); await db.chats.where('tripId').equals(f.id).delete()
    }
  })
  return (await db.trips.get(pai.id))!
}

export async function apagarRoteiro(pai: Trip) {
  const ids = [pai.id, ...(pai.etapas ?? []).map((e) => e.tripId)]
  await db.transaction('rw', [db.trips, db.chats, db.ficheiros, db.capas], async () => {
    for (const id of ids) { await db.trips.delete(id); await db.capas.delete(id); await db.chats.where('tripId').equals(id).delete(); await db.ficheiros.where('tripId').equals(id).delete() }
  })
}

export interface TotaisRoteiro {
  cidades: { cidade: string; valor?: number }[]
  somaCidades: number
  ligacoes?: number
  total: number
  completo: boolean
}

const mid = (m: { min: number; max: number }) => (m.min + m.max) / 2
/** Estimativa: orçamento intermédio de cada cidade + ligações recomendadas (por pessoa × viajantes). */
export function totaisRoteiro(pai: Trip, filhas: Trip[]): TotaisRoteiro {
  const cidades = (pai.etapas ?? []).map((e) => {
    const f = filhas.find((x) => x.id === e.tripId)
    const b = f?.modules.budget?.data as BudgetData | undefined
    return { cidade: e.cidade, valor: b ? total(b, 'intermedio') : undefined }
  })
  const soma = cidades.reduce((s, c) => s + (c.valor ?? 0), 0)
  const con = pai.modules.connections?.data as ConnectionsData | undefined
  const pessoas = Math.max(1, pai.perfil.adultos + pai.perfil.criancas)
  const lig = con ? Math.round(con.pernas.reduce((s, p) => { const o = p.opcoes.find((x) => x.modo === p.recomendada); return s + (o ? mid(o.precoPorPessoa) : 0) }, 0) * pessoas) : undefined
  return { cidades, somaCidades: Math.round(soma), ligacoes: lig, total: Math.round(soma + (lig ?? 0)), completo: cidades.every((c) => c.valor != null) && lig != null }
}
