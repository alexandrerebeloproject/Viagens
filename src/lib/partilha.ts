import { z } from 'zod'
import { dataDoDia } from './itineraryView'
import { formatDate } from './format'
import { safeHttpsUrl } from './deeplinks'
import { agruparPorDia } from './planoFinal'
import type { ItineraryData } from './schemas/itinerary'
import type { Trip } from './types'

/** Versão «só de leitura» de um plano, para partilhar. Não leva ficheiros, despesas, preços nem chaves. */
const Linha = z.object({
  h: z.string().max(10).optional(), t: z.string().max(300), l: z.string().max(300).optional(),
  r: z.string().max(100).optional(), u: z.string().max(1000).optional(),
})
const Dia = z.object({ d: z.string().max(120), i: z.array(Linha).max(60) })
const Partilha = z.object({ v: z.literal(1), titulo: z.string().max(200), rota: z.string().max(300), datas: z.string().max(60), dias: z.array(Dia).max(120) })
export type Partilha = z.infer<typeof Partilha>

export function criarPartilha(trip: Trip, o: { codigos?: boolean } = {}): Partilha {
  const dias: Partilha['dias'] = agruparPorDia(trip.planoFinal?.itens ?? []).map((g) => ({
    d: g.data ? formatDate(g.data) : 'Sem data',
    i: g.itens.map((x) => ({
      t: x.titulo,
      ...(x.hora ? { h: x.hora } : {}), ...(x.local ? { l: x.local } : {}),
      ...(o.codigos && x.referencia ? { r: x.referencia } : {}), ...(safeHttpsUrl(x.link) ? { u: safeHttpsUrl(x.link) } : {}),
    })),
  }))
  const it = trip.modules.itinerary?.data as ItineraryData | undefined
  for (const d of it?.dias ?? []) {
    const data = dataDoDia(trip.dataInicio, d.numero)
    dias.push({
      d: `Dia ${d.numero}${data ? ` · ${formatDate(data)}` : ''}: ${d.tema}`.slice(0, 120),
      i: d.blocos.map((b) => ({ h: b.hora, t: b.atividade, ...(b.local.nome ? { l: b.local.nome } : {}) })),
    })
  }
  const datas = trip.dataInicio ? `${formatDate(trip.dataInicio)}${trip.dataFim ? ` – ${formatDate(trip.dataFim)}` : ''}` : ''
  return { v: 1, titulo: trip.titulo, rota: `${trip.origem} → ${trip.destino}`, datas, dias }
}

export function textoPartilha(p: Partilha): string {
  const linhas = [p.titulo, `${p.rota}${p.datas ? ` · ${p.datas}` : ''}`]
  for (const d of p.dias) {
    linhas.push('', d.d)
    for (const x of d.i) linhas.push(`• ${[x.h, x.t].filter(Boolean).join(' ')}${x.l ? ` — ${x.l}` : ''}${x.r ? ` (ref. ${x.r})` : ''}`)
  }
  return linhas.join('\n')
}

const MAX_BYTES = 500_000

async function transformar(dados: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const w = t.writable.getWriter()
  void w.write(dados as BufferSource).catch(() => undefined)
  void w.close().catch(() => undefined)
  const leitor = t.readable.getReader()
  const partes: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    total += value.length
    if (total > MAX_BYTES) throw new Error('Plano demasiado grande.')
    partes.push(value)
  }
  const out = new Uint8Array(total)
  let i = 0
  for (const p of partes) { out.set(p, i); i += p.length }
  return out
}

/** Comprime o plano para caber no próprio link (base64 seguro para URL). */
export async function codificar(p: Partilha): Promise<string> {
  const b = await transformar(new TextEncoder().encode(JSON.stringify(p)), new CompressionStream('deflate-raw'))
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Lê um link partilhado. O conteúdo vem de fora: é validado e os links que não sejam https são retirados. */
export async function descodificar(texto: string): Promise<Partilha> {
  try {
    const bin = atob(texto.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = await transformar(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))
    const p = Partilha.parse(JSON.parse(new TextDecoder().decode(bytes)))
    return { ...p, dias: p.dias.map((d) => ({ ...d, i: d.i.map((x) => ({ ...x, u: safeHttpsUrl(x.u) })) })) }
  } catch {
    throw new Error('Este link não é válido ou está incompleto.')
  }
}

export const linkPartilha = async (p: Partilha, base = `${location.origin}${location.pathname}`) => `${base}#/ver/${await codificar(p)}`
