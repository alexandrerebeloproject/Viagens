import { beforeEach, describe, expect, it } from 'vitest'
import { createTripObject, db, defaultProfile, deleteTrip, exportTrips, getSettings, importTrips, saveSettings, saveTrip } from './db'

const mk = (destino = 'Roma') => createTripObject({ origem: 'Lisboa', destino, perfil: defaultProfile })

beforeEach(async () => { await db.trips.clear(); await db.chats.clear(); await db.settings.clear() })

describe('db', () => {
  it('cria, persiste e apaga viagens', async () => {
    const t = mk()
    expect(t.titulo).toBe('Viagem a Roma')
    await saveTrip(t)
    expect((await db.trips.get(t.id))?.destino).toBe('Roma')
    await db.chats.add({ tripId: t.id, role: 'user', content: 'olá', createdAt: '' })
    await deleteTrip(t.id)
    expect(await db.trips.count()).toBe(0)
    expect(await db.chats.count()).toBe(0)
  })
  it('exporta e importa (round-trip)', async () => {
    const a = mk('Roma'), b = mk('Paris')
    const json = exportTrips([a, b])
    expect(await importTrips(json)).toBe(2)
    expect(await db.trips.count()).toBe(2)
    expect(await importTrips(json)).toBe(2) // substitui, não duplica
    expect(await db.trips.count()).toBe(2)
  })
  it('rejeita ficheiros inválidos', async () => {
    await expect(importTrips('não json')).rejects.toThrow(/JSON/)
    await expect(importTrips('{"app":"outra"}')).rejects.toThrow(/Viagens/)
  })
  it('guarda definições com valores por omissão', async () => {
    expect((await getSettings()).model).toBeTruthy()
    await saveSettings({ ...(await getSettings()), apiKey: 'abc' })
    expect((await getSettings()).apiKey).toBe('abc')
  })
})

describe('cópia de segurança com ficheiros', async () => {
  const { exportBackup, importTrips: imp, db: d, createTripObject: mk, defaultProfile: perfil } = await import('./db')
  it('exporta e volta a importar os ficheiros anexados', async () => {
    const t = mk({ origem: 'Lisboa', destino: 'Roma', perfil })
    await d.trips.put(t)
    // o fake-indexeddb não preserva Blobs: simula a leitura que o browser faria
    const { vi } = await import('vitest')
    const spy = vi.spyOn(d.ficheiros, 'toArray').mockResolvedValue([{ id: 'f1', tripId: t.id, nome: 'bilhete.txt', tipo: 'text/plain', tamanho: 3, blob: new Blob(['olá'], { type: 'text/plain' }), criadoEm: '2026-01-01' }])
    const json = await exportBackup([t])
    spy.mockRestore()
    expect(JSON.parse(json).ficheiros[0].dados).toBe(btoa(unescape(encodeURIComponent('olá'))))
    expect(JSON.parse(json).ficheiros).toHaveLength(1)
    await d.ficheiros.clear()
    await imp(json)
    const f = await d.ficheiros.get('f1')
    expect(f?.nome).toBe('bilhete.txt')
  })
})

describe('base de dados: capas retiradas', () => {
  it('abre uma base de dados que ainda tem a tabela de capas e apaga-a', async () => {
    const { default: Dexie } = await import('dexie')
    const nome = 'viagens-capas-' + Math.random()
    const antiga = new Dexie(nome)
    antiga.version(1).stores({ trips: 'id, destino, dataInicio, updatedAt', settings: 'id', cache: 'key, expiresAt', chats: '++id, tripId, createdAt' })
    antiga.version(2).stores({ ficheiros: 'id, tripId, itemId' })
    antiga.version(3).stores({ capas: 'tripId' })
    await antiga.open(); antiga.close()
    const { ViagensDB } = await import('./db')
    const nova = new ViagensDB(nome)
    await nova.open()
    expect(nova.tables.map((t) => t.name)).not.toContain('capas')
    expect(nova.tables.map((t) => t.name)).toContain('trips')
    nova.close()
  })
})
