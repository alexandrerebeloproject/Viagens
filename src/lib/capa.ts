import { useSyncExternalStore } from 'react'
import { db, getSettings } from './db'
import { nomeParaFoto } from './foto'
import { LLMError, errorFromStatus } from './llm/errors'
import type { Settings, Trip } from './types'

/** Modelo de imagem do Gemini por omissão (pode ser mudado em Definições). */
export const MODELO_IMAGEM = 'gemini-2.5-flash-image'
const BASE = 'https://generativelanguage.googleapis.com/v1beta'

/** Cidades a visitar: as etapas do roteiro ou o destino. Sem repetidos. */
export function cidadesDaViagem(t: Pick<Trip, 'destino' | 'etapas'>): string[] {
  const lista = t.etapas?.length ? t.etapas.map((e) => e.cidade) : [t.destino]
  const vistas = new Set<string>()
  return lista.map((c) => c.trim()).filter((c) => c && !vistas.has(c.toLowerCase()) && vistas.add(c.toLowerCase()))
}

/** Identifica as cidades para que a capa foi criada (se mudarem, a capa fica desatualizada). */
export const chaveCapa = (t: Pick<Trip, 'destino' | 'etapas'>) => cidadesDaViagem(t).map((c) => nomeParaFoto(c).toLowerCase()).join(' | ')

/** Pedido ao modelo de imagem: os monumentos das cidades numa só fotografia ao pôr do sol (hora dourada). */
export function promptCapa(cidades: string[]): string {
  const varias = cidades.length > 1
  return [
    'Photorealistic wide panoramic travel photograph, 16:9 landscape format.',
    `A single seamless, believable cityscape that brings together the most iconic, instantly recognisable monuments and landmarks of ${cidades.join('; ')}.`,
    varias
      ? 'Blend the landmarks of the different cities naturally and harmoniously into one scene, as if all seen together from an elevated viewpoint, with the most famous monuments clearly visible.'
      : 'Show several of its most famous monuments together, as seen from an elevated viewpoint over the historic centre.',
    'Golden hour at sunset: warm golden and orange light on the facades, soft pink and violet sky with scattered clouds, street lights and windows starting to glow,',
    'gentle atmospheric haze in the distance, rich depth with rooftops, streets and trees in the foreground.',
    'Cinematic, high dynamic range, professional travel photography, sharp details, warm colour grading.',
    'No text, no lettering, no captions, no logos, no watermarks, no borders, no people in the foreground.',
  ].join(' ')
}

/** Chave do Gemini, mesmo que o fornecedor ativo seja outro. */
export function chaveGemini(s: Pick<Settings, 'provider' | 'apiKey' | 'guardados'>): string | undefined {
  const k = s.provider === 'gemini' ? s.apiKey : s.guardados?.gemini?.apiKey
  return k?.trim() || undefined
}

interface RespostaImagem {
  candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string }; text?: string }[] }; finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
}

/** Gera uma imagem com o Gemini e devolve-a como Blob. */
export async function gerarImagem(o: { apiKey: string; model: string; prompt: string; signal?: AbortSignal }): Promise<Blob> {
  let res: Response
  try {
    res = await fetch(`${BASE}/models/${encodeURIComponent(o.model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': o.apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: o.prompt }] }],
        generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '16:9' } },
      }),
      signal: o.signal,
    })
  } catch {
    throw new LLMError(o.signal?.aborted ? 'cancelled' : 'network')
  }
  if (!res.ok) throw errorFromStatus(res.status, await res.text().catch(() => ''))
  const j = (await res.json()) as RespostaImagem
  if (j.promptFeedback?.blockReason) throw new LLMError('blocked', j.promptFeedback.blockReason)
  for (const p of j.candidates?.[0]?.content?.parts ?? []) {
    const d = p.inlineData?.data ?? p.inline_data?.data
    if (d) return new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], { type: p.inlineData?.mimeType ?? p.inline_data?.mime_type ?? 'image/png' })
  }
  throw new LLMError('invalid', 'o modelo não devolveu nenhuma imagem; confirma em Definições que o modelo de imagem gera imagens')
}

// Estado das capas em criação (para mostrar «A criar a capa…» em qualquer página).
type Estado = { aGerar: boolean; erro?: string }
let estados: Record<string, Estado> = {}
const ouvintes = new Set<() => void>()
const definir = (id: string, e: Estado | undefined) => {
  const n = { ...estados }
  if (e) n[id] = e; else delete n[id]
  estados = n
  ouvintes.forEach((f) => f())
}
const subscrever = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }
export function useEstadoCapa(tripId: string): Estado | undefined {
  return useSyncExternalStore(subscrever, () => estados[tripId])
}

/** Cria (ou refaz) a capa da viagem com IA e guarda-a. Lança o erro se falhar. */
export async function criarCapa(trip: Pick<Trip, 'id' | 'destino' | 'etapas'>, settings?: Settings): Promise<void> {
  if (estados[trip.id]?.aGerar) return
  const s = settings ?? (await getSettings())
  const apiKey = chaveGemini(s)
  if (!apiKey) throw new Error('Para criar a capa com IA é preciso uma chave do Gemini em Definições.')
  const model = s.modeloImagem?.trim() || MODELO_IMAGEM
  definir(trip.id, { aGerar: true })
  try {
    const blob = await gerarImagem({ apiKey, model, prompt: promptCapa(cidadesDaViagem(trip)) })
    // A viagem pode ter sido apagada entretanto.
    if (await db.trips.get(trip.id)) await db.capas.put({ tripId: trip.id, blob, cidades: chaveCapa(trip), modelo: model, criadaEm: new Date().toISOString() })
    definir(trip.id, undefined)
  } catch (e) {
    const erro = (e as Error).message
    definir(trip.id, { aGerar: false, erro })
    throw e
  }
}

/** Ao criar uma viagem: cria a capa em segundo plano, se houver chave do Gemini e a opção estiver ligada. Nunca falha. */
export async function capaAutomatica(trip: Pick<Trip, 'id' | 'destino' | 'etapas'>): Promise<void> {
  try {
    const s = await getSettings()
    if (s.capasIA === false || !chaveGemini(s)) return
    await criarCapa(trip, s)
  } catch { /* fica a foto da Wikipédia; o erro aparece na capa */ }
}

/** Depois de editar a viagem: se já tinha capa com IA e as cidades mudaram, refá-la. */
export async function atualizarCapaSeMudou(trip: Pick<Trip, 'id' | 'destino' | 'etapas'>): Promise<void> {
  const c = await db.capas.get(trip.id).catch(() => undefined)
  if (c && c.cidades !== chaveCapa(trip)) await capaAutomatica(trip)
}

export async function apagarCapa(tripId: string) {
  await db.capas.delete(tripId)
  definir(tripId, undefined)
}

// Capas em falta (viagens criadas antes desta funcionalidade): criadas uma a uma, uma tentativa por viagem e sessão.
type Progresso = { feitas: number; total: number; erro?: string }
let progresso: Progresso | undefined
let aCorrer = false
const ouvintesProg = new Set<() => void>()
const definirProg = (p: Progresso | undefined) => { progresso = p; ouvintesProg.forEach((f) => f()) }
export function useProgressoCapas(): Progresso | undefined {
  return useSyncExternalStore((f) => { ouvintesProg.add(f); return () => { ouvintesProg.delete(f) } }, () => progresso)
}
const CHAVE_TENTADAS = 'capas-ia-tentadas'
const tentadas = (): Set<string> => { try { return new Set(JSON.parse(sessionStorage.getItem(CHAVE_TENTADAS) ?? '[]') as string[]) } catch { return new Set() } }
const marcarTentada = (id: string) => { try { sessionStorage.setItem(CHAVE_TENTADAS, JSON.stringify([...tentadas(), id])) } catch { /* sem sessionStorage */ } }

/** Cria as capas com IA das viagens que ainda não têm (se houver chave do Gemini e a opção estiver ligada). */
export async function criarCapasEmFalta(trips: Pick<Trip, 'id' | 'destino' | 'etapas' | 'filhaDe'>[]): Promise<void> {
  if (aCorrer) return
  aCorrer = true
  try {
    const s = await getSettings()
    if (s.capasIA === false || !chaveGemini(s)) return
    const existentes = new Set(await db.capas.toCollection().primaryKeys())
    const ja = tentadas()
    const falta = trips.filter((t) => !t.filhaDe && !existentes.has(t.id) && !ja.has(t.id))
    if (!falta.length) return
    let feitas = 0
    definirProg({ feitas, total: falta.length })
    for (const t of falta) {
      marcarTentada(t.id)
      try {
        await criarCapa(t, s)
        definirProg({ feitas: ++feitas, total: falta.length })
      } catch (e) {
        definirProg({ feitas, total: falta.length, erro: (e as Error).message })
        // Quota, chave ou modelo: as seguintes falhariam pelo mesmo motivo.
        if (e instanceof LLMError && ['quota', 'auth', 'model', 'network'].includes(e.kind)) return
      }
    }
    if (!progresso?.erro) definirProg(undefined)
  } finally {
    aCorrer = false
  }
}
