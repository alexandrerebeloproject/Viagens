import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing } from 'lucide-react'
import { Button } from './ui/Button'
import { lembretes, notificar } from '@/lib/lembretes'
import type { Trip } from '@/lib/types'

/** Avisos do que está a chegar. As notificações do sistema só aparecem com a app aberta (não há servidor). */
export default function Lembretes({ trips }: { trips: Trip[] }) {
  const lista = useMemo(() => lembretes(trips), [trips])
  const [permissao, setPermissao] = useState(() => (typeof Notification === 'undefined' ? 'indisponivel' : Notification.permission))
  useEffect(() => { void notificar(lista) }, [lista, permissao])
  if (!lista.length) return null
  return (
    <section aria-label="Lembretes" className="vidro space-y-2 rounded-2xl border-gold/40 p-3 text-sm">
      <h2 className="flex items-center gap-2 font-semibold"><BellRing size={17} className="text-gold" aria-hidden="true" />A não esquecer</h2>
      <ul className="space-y-1">
        {lista.map((l) => <li key={l.id}><Link to={`/em-viagem/${l.tripId}`} className="hover:underline"><strong>{l.titulo}:</strong> {l.texto}</Link></li>)}
      </ul>
      {permissao === 'default' && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => void Notification.requestPermission().then(setPermissao)}>Ativar notificações</Button>
          <span className="text-xs text-slate-500">Aparecem quando abres a app. Para alarmes com a app fechada, usa o «Calendário com lembretes» no plano.</span>
        </div>
      )}
    </section>
  )
}
