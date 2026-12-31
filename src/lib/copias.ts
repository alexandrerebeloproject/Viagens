import { useSyncExternalStore } from 'react'
import { db, exportBackup, getSettings, saveSettings } from './db'
import { useSettings } from '@/store/settingsStore'

/** Pede ao browser para não apagar os dados da app quando tiver pouco espaço. Devolve se ficaram protegidos. */
export async function pedirArmazenamentoPersistente(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export const DIAS_AVISO_COPIA = 30

/** Mensagem de lembrete da cópia de segurança, ou undefined se não for preciso lembrar. */
export function avisoCopia(o: { ultimaCopia?: string; ultimaAlteracao?: string; nViagens: number; agora?: Date }): string | undefined {
  if (!o.nViagens) return undefined
  if (!o.ultimaCopia) return 'Ainda não fizeste nenhuma cópia de segurança das tuas viagens. Ficam guardadas só neste dispositivo.'
  if (o.ultimaAlteracao && o.ultimaAlteracao <= o.ultimaCopia) return undefined
  const dias = Math.floor(((o.agora ?? new Date()).getTime() - new Date(o.ultimaCopia).getTime()) / 86400000)
  return dias >= DIAS_AVISO_COPIA ? `A última cópia de segurança foi há ${dias} dias e as tuas viagens mudaram desde então.` : undefined
}

export async function registarCopia(agora = new Date()) {
  const ultimaCopia = agora.toISOString()
  // Pelo estado das definições (se já carregado), para uma alteração posterior não repor o valor antigo.
  const st = useSettings.getState()
  if (st.loaded) await st.update({ ultimaCopia })
  else await saveSettings({ ...(await getSettings()), ultimaCopia })
}

// ── Cópia automática para um ficheiro escolhido (Chrome/Edge no computador: File System Access API) ──

interface Handle {
  name: string
  queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>
  requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState>
  createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }>
}
type JanelaComFicheiros = Window & { showSaveFilePicker?: (o: unknown) => Promise<Handle> }

export const copiaAutomaticaSuportada = () => typeof window !== 'undefined' && 'showSaveFilePicker' in window

export type EstadoCopia = { estado: 'desligada' } | { estado: 'ok'; ficheiro: string; em?: string } | { estado: 'permissao'; ficheiro: string } | { estado: 'erro'; ficheiro: string; erro: string }
let estado: EstadoCopia = { estado: 'desligada' }
const ouvintes = new Set<() => void>()
const definir = (e: EstadoCopia) => { estado = e; ouvintes.forEach((f) => f()) }
export const useEstadoCopia = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }, () => estado)

const lerHandle = async () => (await db.kv.get('copiaAutomatica'))?.v as Handle | undefined

/** Pede ao utilizador o ficheiro onde guardar a cópia automática e faz logo a primeira cópia. */
export async function escolherFicheiroCopia(): Promise<void> {
  const w = window as JanelaComFicheiros
  if (!w.showSaveFilePicker) throw new Error('Este browser não permite cópias automáticas. Usa o Chrome ou o Edge no computador.')
  const h = await w.showSaveFilePicker({ suggestedName: 'viagens-copia-automatica.json', types: [{ description: 'Cópia das viagens', accept: { 'application/json': ['.json'] } }] })
  await db.kv.put({ k: 'copiaAutomatica', v: h })
  await escreverCopia(h)
}

export async function desligarCopiaAutomatica() {
  await db.kv.delete('copiaAutomatica')
  definir({ estado: 'desligada' })
}

/** Volta a dar permissão (tem de ser chamado a partir de um clique). */
export async function retomarCopiaAutomatica(): Promise<void> {
  const h = await lerHandle()
  if (!h) return
  if ((await h.requestPermission({ mode: 'readwrite' })) === 'granted') await escreverCopia(h)
}

async function escreverCopia(h: Handle) {
  try {
    const w = await h.createWritable()
    await w.write(await exportBackup(await db.trips.toArray()))
    await w.close()
    const agora = new Date()
    await registarCopia(agora)
    definir({ estado: 'ok', ficheiro: h.name, em: agora.toISOString() })
  } catch (e) {
    definir({ estado: 'erro', ficheiro: h.name, erro: (e as Error).message })
  }
}

/** Atualiza a cópia automática, se estiver ligada e com permissão. Sem permissão, fica à espera de um clique. */
export async function atualizarCopiaAutomatica(): Promise<void> {
  try {
    const h = await lerHandle()
    if (!h) return definir({ estado: 'desligada' })
    if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted') return definir({ estado: 'permissao', ficheiro: h.name })
    await escreverCopia(h)
  } catch {
    /* sem IndexedDB ou sem suporte: ignora */
  }
}
