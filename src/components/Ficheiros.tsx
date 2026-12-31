import { useRef } from 'react'
import { confirmar } from '@/lib/dialogs'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, ExternalLink, FileText, Image as Img, Paperclip, Trash2 } from 'lucide-react'
import { db, patchTrip } from '@/lib/db'
import { novoFicheiro, tamanhoLegivel } from '@/lib/planoFinal'
import type { Ficheiro } from '@/lib/types'

const abrir = (f: Ficheiro) => {
  const url = URL.createObjectURL(f.blob)
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
const descarregar = (f: Ficheiro) => {
  const url = URL.createObjectURL(f.blob)
  const a = document.createElement('a'); a.href = url; a.download = f.nome; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Ficheiros (bilhetes, faturas…) de um item, ou gerais se `itemId` não for dado. Ficam só neste browser. */
export default function Ficheiros({ tripId, itemId, rotulo = 'Anexar ficheiros' }: { tripId: string; itemId?: string; rotulo?: string }) {
  const lista = useLiveQuery(() => db.ficheiros.where('tripId').equals(tripId).filter((f) => f.itemId === itemId).toArray(), [tripId, itemId])
  const input = useRef<HTMLInputElement>(null)
  // Marca a viagem como alterada: assim a cópia automática e o lembrete de cópia contam com os ficheiros.
  const marcarAlterada = () => patchTrip(tripId, () => ({})).catch(() => undefined)

  const adicionar = async (files: FileList | null) => {
    if (!files?.length) return
    await db.ficheiros.bulkAdd([...files].map((f) => novoFicheiro(tripId, f, itemId)))
    await marcarAlterada()
    void navigator.storage?.persist?.()
    if (input.current) input.current.value = ''
  }

  return (
    <div className="space-y-1">
      {(lista ?? []).length > 0 && (
        <ul className="space-y-1">
          {lista!.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-100 px-2 py-1 text-sm dark:bg-slate-800">
              {f.tipo.startsWith('image/') ? <Img size={16} /> : <FileText size={16} />}
              <button type="button" className="min-w-0 flex-1 truncate text-left underline" onClick={() => abrir(f)} title="Abrir">{f.nome}</button>
              <span className="text-xs text-slate-500">{tamanhoLegivel(f.tamanho)}</span>
              <button type="button" aria-label={`Abrir ${f.nome}`} onClick={() => abrir(f)}><ExternalLink size={16} /></button>
              <button type="button" aria-label={`Descarregar ${f.nome}`} onClick={() => descarregar(f)}><Download size={16} /></button>
              <button type="button" aria-label={`Apagar ${f.nome}`} onClick={async () => { if (await confirmar(`Apagar o ficheiro "${f.nome}"?`)) void db.ficheiros.delete(f.id).then(marcarAlterada) }}><Trash2 size={16} className="text-red-600" /></button>
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" multiple accept="image/*,application/pdf,.pdf,.doc,.docx,.txt" className="sr-only" aria-label={rotulo} onChange={(e) => void adicionar(e.target.files)} />
      <button type="button" onClick={() => input.current?.click()} className="inline-flex items-center gap-1 text-sm text-sky-700 underline dark:text-sky-400"><Paperclip size={14} />{rotulo}</button>
    </div>
  )
}
