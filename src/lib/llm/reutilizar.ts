import { db } from '../db'
import type { Source } from '../types'
import type { LLMProvider } from './provider'

/** Uma pesquisa igual (mesmo pedido, modelo e opção de web) serve durante 3 dias. */
export const VALIDADE_PESQUISA_MS = 3 * 24 * 60 * 60 * 1000

type Pesquisa = { text: string; sources: Source[] }

async function chave(partes: string[]): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(partes.join('\u0000')))
  return 'ia:' + [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Poupa quota: reaproveita a pesquisa de um pedido exatamente igual (ex.: viagem duplicada, ou uma geração
 * que falhou a meio). Com `fresco` (regenerar) pesquisa sempre de novo.
 * A pesquisa só fica guardada para outras vezes depois de `concluir()`, ou se a geração falhar por razões alheias ao conteúdo.
 */
export function comReutilizacao(provider: LLMProvider, o: { model: string; pesquisaWeb: boolean; fresco: boolean; agora?: () => number }) {
  const agora = o.agora ?? Date.now
  let usada: string | undefined
  const reutilizador: LLMProvider = {
    async research(prompt, opts) {
      const k = await chave([o.model, String(o.pesquisaWeb), opts.system, prompt])
      if (!o.fresco) {
        const c = await db.cache.get(k).catch(() => undefined)
        if (c && c.expiresAt > agora()) { usada = k; return c.value as Pesquisa }
      }
      const r = await provider.research(prompt, opts)
      usada = k
      await db.cache.put({ key: k, value: r, expiresAt: agora() + VALIDADE_PESQUISA_MS }).catch(() => undefined)
      return r
    },
    structure: (text, schema, opts) => provider.structure(text, schema, opts),
    chat: (messages, opts) => provider.chat(messages, opts),
  }
  return {
    provider: reutilizador,
    /** Esquece a pesquisa (o resultado não prestava: a próxima tentativa deve pesquisar de novo). */
    async esquecer() { if (usada) await db.cache.delete(usada).catch(() => undefined) },
  }
}
