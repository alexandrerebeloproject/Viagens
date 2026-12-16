import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Plus, Upload } from 'lucide-react'
import { db, exportTrips, importTrips } from '@/lib/db'
import { daysBetween, daysUntil, formatDate } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { downloadText } from '@/lib/download'

export default function Home() {
  const trips = useLiveQuery(() => db.trips.orderBy('updatedAt').reverse().toArray(), [])
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  const onImport = async (file?: File) => {
    if (!file) return
    try {
      const n = await importTrips(await file.text())
      setMsg(`${n} viagem(ns) importada(s).`)
    } catch (e) {
      setMsg((e as Error).message)
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">As minhas viagens</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={16} />Importar</Button>
          <Button variant="secondary" disabled={!trips?.length} onClick={() => downloadText(exportTrips(trips ?? []), 'viagens-backup.json', 'application/json')}><Download size={16} />Exportar</Button>
          <Link to="/nova"><Button><Plus size={16} />Nova viagem</Button></Link>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Importar ficheiro" onChange={(e) => void onImport(e.target.files?.[0])} />
      </div>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {trips && trips.length === 0 && (
        <Card className="text-center"><p className="mb-3">Ainda não tens viagens.</p><Link to="/nova"><Button>Planear a primeira viagem</Button></Link></Card>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {trips?.filter((t) => !t.filhaDe).map((t) => {
          const until = daysUntil(t.dataInicio)
          const dias = daysBetween(t.dataInicio, t.dataFim)
          return (
            <Link key={t.id} to={`/viagem/${t.id}`}>
              <Card className="h-full hover:border-sky-500">
                <h2 className="font-semibold">{t.titulo}</h2>
                <p className="text-sm text-slate-500">{t.etapas?.length ? `Roteiro · ${t.etapas.length} cidades · ` : ''}{t.origem} → {t.destino}</p>
                <p className="mt-2 text-sm">{formatDate(t.dataInicio)}{t.dataFim ? ` – ${formatDate(t.dataFim)}` : ''}{dias ? ` · ${dias} dias` : ''}</p>
                {until !== undefined && until >= 0 && <p className="text-xs text-sky-700 dark:text-sky-400">Faltam {until} dia(s)</p>}
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
