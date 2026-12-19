import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import DestinoFoto from './DestinoFoto'
import { db } from '@/lib/db'
import type { Trip } from '@/lib/types'

// Um URL por imagem guardada (as capas são poucas e pequenas; não se revogam para não partir imagens ainda visíveis).
const urls = new WeakMap<Blob, string>()
const urlDe = (b: Blob) => {
  let u = urls.get(b)
  if (!u) { u = URL.createObjectURL(b); urls.set(b, u) }
  return u
}

/** URL da capa criada com IA para esta viagem (ou undefined). */
export function useCapaUrl(tripId?: string): string | undefined {
  const capa = useLiveQuery(() => (tripId ? db.capas.get(tripId) : undefined), [tripId])
  return capa?.blob instanceof Blob ? urlDe(capa.blob) : undefined
}

/** Capa de uma viagem: a imagem criada com IA (monumentos das cidades) ou, se não houver, a foto do destino. */
export default function CapaViagem({ trip, className, children, zoom }: { trip: Pick<Trip, 'id' | 'destino' | 'etapas'>; className?: string; children?: ReactNode; zoom?: boolean }) {
  const imagem = useCapaUrl(trip.id)
  return <DestinoFoto destino={trip.etapas?.[0]?.cidade ?? trip.destino} imagem={imagem} className={className} zoom={zoom}>{children}</DestinoFoto>
}
