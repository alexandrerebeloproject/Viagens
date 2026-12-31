import Dexie, { type EntityTable } from 'dexie'
import type { CacheEntry, ChatMessage, Ficheiro, ModuleKey, ModuleResult, Settings, Trip, TravelerProfile } from './types'

export const defaultProfile: TravelerProfile = {
  tipo: 'casal',
  adultos: 2,
  criancas: 0,
  idadesCriancas: [],
  interesses: [],
  ritmo: 'moderado',
  mobilidadeReduzida: false,
  nacionalidade: 'PT',
}

export const defaultSettings: Settings = {
  id: 'main',
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-flash-latest',
  moedaPreferida: 'EUR',
  idioma: 'pt-PT',
  perfilPorOmissao: defaultProfile,
  tema: 'escuro',
  layoutNoite: true,
  pesquisaWeb: true,
}

export class ViagensDB extends Dexie {
  trips!: EntityTable<Trip, 'id'>
  settings!: EntityTable<Settings, 'id'>
  cache!: EntityTable<CacheEntry, 'key'>
  chats!: EntityTable<ChatMessage, 'id'>
  ficheiros!: EntityTable<Ficheiro, 'id'>
  kv!: EntityTable<{ k: string; v: unknown }, 'k'>

  constructor(name = 'viagens') {
    super(name)
    this.version(1).stores({
      trips: 'id, destino, dataInicio, updatedAt',
      settings: 'id',
      cache: 'key, expiresAt',
      chats: '++id, tripId, createdAt',
    })
    this.version(2).stores({ ficheiros: 'id, tripId, itemId' })
    // As capas criadas com IA foram retiradas: apaga a tabela (e as imagens) de quem já a tinha.
    this.version(4).stores({ capas: null })
    // Valores avulsos que não cabem nas definições (ex.: o ficheiro escolhido para a cópia automática).
    this.version(5).stores({ kv: 'k' })
  }
}

export const db = new ViagensDB()

export const newId = () => crypto.randomUUID()

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main')
  // Novo visual (noite, vidro e dourado): quem já tinha definições guardadas passa uma vez para o tema escuro.
  if (s && !s.layoutNoite) {
    const migradas: Settings = { ...defaultSettings, ...s, tema: 'escuro', layoutNoite: true }
    await db.settings.put(migradas)
    return migradas
  }
  return { ...defaultSettings, ...s }
}
export async function saveSettings(s: Settings) {
  await db.settings.put(s)
}

export function createTripObject(
  input: Pick<Trip, 'origem' | 'destino' | 'perfil'> & Partial<Trip>,
): Trip {
  const now = new Date().toISOString()
  return {
    id: newId(),
    flexivel: false,
    moeda: 'EUR',
    modules: {},
    bookings: [],
    checklist: [],
    notes: '',
    createdAt: now,
    updatedAt: now,
    ...input,
    titulo: input.titulo?.trim() || `Viagem a ${input.destino}`,
  }
}

export async function saveTrip(trip: Trip) {
  await db.trips.put({ ...trip, updatedAt: new Date().toISOString() })
}
/** Altera campos de nível superior da viagem (reservas, checklist, contactos) de forma atómica. */
export async function patchTrip(tripId: string, fn: (t: Trip) => Partial<Trip>) {
  await db.transaction('rw', db.trips, async () => {
    const t = await db.trips.get(tripId)
    if (!t) throw new Error('Viagem não encontrada.')
    await db.trips.put({ ...t, ...fn(t), updatedAt: new Date().toISOString() })
  })
}

/** Guarda o resultado de um módulo sem sobrescrever outras alterações à viagem. */
export async function saveModule(tripId: string, key: ModuleKey, result: ModuleResult) {
  await db.transaction('rw', db.trips, async () => {
    const t = await db.trips.get(tripId)
    if (!t) throw new Error('Viagem não encontrada.')
    await db.trips.put({ ...t, modules: { ...t.modules, [key]: result }, updatedAt: new Date().toISOString() })
  })
}

/** Atualiza só os dados de um módulo já gerado (edições manuais), mantendo fontes e metadados. */
export async function updateModuleData<T>(tripId: string, key: ModuleKey, updater: (data: T) => T) {
  await db.transaction('rw', db.trips, async () => {
    const t = await db.trips.get(tripId)
    const m = t?.modules[key]
    if (!t || !m) throw new Error('Módulo não encontrado.')
    await db.trips.put({ ...t, modules: { ...t.modules, [key]: { ...m, data: updater(m.data as T) } }, updatedAt: new Date().toISOString() })
  })
}

export async function deleteTrip(id: string) {
  await db.transaction('rw', db.trips, db.chats, db.ficheiros, async () => {
    await db.trips.delete(id)
    await db.ficheiros.where('tripId').equals(id).delete()
    await db.chats.where('tripId').equals(id).delete()
  })
}

// ---- Exportar / importar (backup manual) ----
/** Ficheiro anexado, serializado em base64 para caber no JSON. */
export type FicheiroBackup = Omit<Ficheiro, 'blob'> & { dados: string }
export interface BackupFile { app: 'viagens'; version: 1 | 2; exportedAt: string; trips: Trip[]; ficheiros?: FicheiroBackup[] }

export function exportTrips(trips: Trip[], ficheiros?: FicheiroBackup[]): string {
  const f: BackupFile = { app: 'viagens', version: ficheiros ? 2 : 1, exportedAt: new Date().toISOString(), trips, ...(ficheiros ? { ficheiros } : {}) }
  return JSON.stringify(f, null, 2)
}

const blobParaBase64 = async (b: Blob): Promise<string> => {
  if (typeof b.arrayBuffer === 'function') {
    const bytes = new Uint8Array(await b.arrayBuffer())
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(bin)
  }
  return new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, ''))
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })
}
const base64ParaBlob = (d: string, tipo: string) => new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], { type: tipo })

/** Cópia de segurança completa: viagens e ficheiros anexados (bilhetes, faturas…). */
export async function exportBackup(trips: Trip[]): Promise<string> {
  const ids = new Set(trips.map((t) => t.id))
  const fs = (await db.ficheiros.toArray()).filter((f) => ids.has(f.tripId))
  const ficheiros = await Promise.all(fs.map(async ({ blob, ...resto }) => ({ ...resto, dados: await blobParaBase64(blob) })))
  return exportTrips(trips, ficheiros)
}

/** Importa viagens de JSON. Viagens com id existente são substituídas. Devolve nº importado. */
export async function importTrips(json: string): Promise<number> {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('Ficheiro inválido: não é JSON.')
  }
  const f = parsed as Partial<BackupFile>
  if (f?.app !== 'viagens' || !Array.isArray(f.trips)) {
    throw new Error('Ficheiro inválido: não é uma cópia de segurança da app Viagens.')
  }
  const valid = f.trips.filter((t): t is Trip => !!t && typeof t.id === 'string' && typeof t.destino === 'string')
  await db.trips.bulkPut(valid)
  const fs = (f.ficheiros ?? []).filter((x) => x && typeof x.id === 'string' && typeof x.dados === 'string')
  if (fs.length) await db.ficheiros.bulkPut(fs.map(({ dados, ...resto }) => ({ ...resto, blob: base64ParaBlob(dados, resto.tipo) })))
  return valid.length
}
