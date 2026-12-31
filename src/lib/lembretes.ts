import { eVoo } from './export/ics'
import type { Trip } from './types'

export interface Lembrete { id: string; tripId: string; titulo: string; texto: string; quando: 'hoje' | 'amanha' | 'breve' }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Dias de calendário entre hoje e a data (AAAA-MM-DD). */
const faltam = (data: string, agora: Date) => Math.round((Date.parse(`${data}T00:00:00Z`) - Date.parse(`${iso(agora)}T00:00:00Z`)) / 86400000)
const quando = (n: number): Lembrete['quando'] => (n <= 0 ? 'hoje' : n === 1 ? 'amanha' : 'breve')
const dia = (n: number) => (n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `daqui a ${n} dias`)

/** O que está a chegar nos planos finais: check-in online dos voos, check-out dos hotéis e fim do cancelamento grátis. */
export function lembretes(trips: Trip[], agora = new Date()): Lembrete[] {
  const out: (Lembrete & { n: number })[] = []
  for (const t of trips) {
    for (const i of t.planoFinal?.itens ?? []) {
      const add = (tipo: string, n: number, texto: string) =>
        out.push({ id: `${tipo}-${i.id}`, tripId: t.id, titulo: t.titulo, texto, quando: quando(n), n })
      if (i.data && eVoo(i.titulo, i.categoria)) {
        const n = faltam(i.data, agora)
        // O check-in online abre, em regra, 24 horas antes (algumas companhias antes).
        if (n >= 0 && n <= 2) add('voo', n, `Voo ${dia(n)}${i.hora ? ` às ${i.hora}` : ''}: ${i.titulo}. Faz o check-in online.`)
      }
      if (i.cancelarAte) {
        const n = faltam(i.cancelarAte, agora)
        if (n >= 0 && n <= 3) add('cancelar', n, `O cancelamento grátis de «${i.titulo}» termina ${dia(n)}.`)
      }
      if (i.categoria === 'hotel' && t.dataFim) {
        const n = faltam(t.dataFim, agora)
        if (n >= 0 && n <= 1) add('checkout', n, `Check-out ${dia(n)}: ${i.titulo}.`)
      }
    }
  }
  return out.sort((a, b) => a.n - b.n).map(({ id, tripId, titulo, texto, quando }) => ({ id, tripId, titulo, texto, quando }))
}

const CHAVE = 'lembretes-avisados'

/** Mostra uma notificação do sistema por lembrete (no máximo uma vez por dia), se o utilizador autorizou. */
export async function notificar(lista: Lembrete[], agora = new Date()): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  let feitos: string[] = []
  try { feitos = JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as string[] } catch { /* começa de novo */ }
  const hoje = iso(agora)
  const novos = lista.filter((l) => l.quando !== 'breve' && !feitos.includes(`${hoje}:${l.id}`))
  if (!novos.length) return
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  for (const l of novos) {
    const opcoes = { body: l.texto, tag: l.id, icon: 'icon-192.png' }
    try {
      if (reg) await reg.showNotification(l.titulo, opcoes)
      else new Notification(l.titulo, opcoes)
      feitos.push(`${hoje}:${l.id}`)
    } catch { /* o browser recusou: o aviso continua visível na app */ }
  }
  try { localStorage.setItem(CHAVE, JSON.stringify(feitos.filter((f) => f.startsWith(hoje)))) } catch { /* sem armazenamento */ }
}
