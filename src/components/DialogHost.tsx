import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import { Button } from './ui/Button'
import { registarAnfitriao, type PedidoDialogo } from '@/lib/dialogs'
import { tocar } from '@/lib/sound'

/** Janela de confirmação/aviso da app (substitui confirm()/alert() do browser). */
export default function DialogHost() {
  const [fila, setFila] = useState<PedidoDialogo[]>([])
  const ok = useRef<HTMLButtonElement>(null)
  const atual = fila[0]

  useEffect(() => {
    registarAnfitriao((p) => { setFila((f) => [...f, p]); tocar('abrir') })
    return () => registarAnfitriao(null)
  }, [])
  useEffect(() => { if (atual) ok.current?.focus() }, [atual])

  const fechar = (v: boolean) => { atual?.resolve(v); setFila((f) => f.slice(1)) }
  useEffect(() => {
    if (!atual) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(false) }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  })

  if (!atual) return null
  const Icone = atual.perigo ? AlertTriangle : HelpCircle
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-sm sm:items-center" style={{ animation: 'fade-in .2s both' }} onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(false) }}>
      <div role={atual.tipo === 'confirmar' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="dlg-titulo" aria-describedby="dlg-msg"
        className="anim-pop w-full max-w-md rounded-3xl border border-white/40 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
        <div className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${atual.perigo ? 'bg-rose-100 text-rose-600' : 'bg-sky-100 text-sky-700'}`}><Icone size={24} /></div>
        <h2 id="dlg-titulo" className="text-xl">{atual.titulo ?? (atual.tipo === 'avisar' ? 'Aviso' : atual.perigo ? 'Tens a certeza?' : 'Confirmar')}</h2>
        <p id="dlg-msg" className="mt-2 text-sm text-slate-600 dark:text-slate-300">{atual.mensagem}</p>
        <div className="mt-5 flex justify-end gap-2">
          {atual.tipo === 'confirmar' && <Button variant="secondary" onClick={() => fechar(false)}>Cancelar</Button>}
          <Button ref={ok} variant={atual.perigo ? 'danger' : 'primary'} onClick={() => { tocar(atual.perigo ? 'erro' : 'sucesso'); fechar(true) }}>{atual.tipo === 'avisar' ? 'OK' : 'Continuar'}</Button>
        </div>
      </div>
    </div>
  )
}
