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
