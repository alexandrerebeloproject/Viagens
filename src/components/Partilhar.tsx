import { useState } from 'react'
import { FileText, Link2, Share2 } from 'lucide-react'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import { downloadBlob } from '@/lib/download'
import { criarPartilha, linkPartilha, textoPartilha } from '@/lib/partilha'
import type { Trip } from '@/lib/types'

/** Partilhar o plano com quem viaja contigo: texto, link só de leitura ou PDF. */
export default function Partilhar({ trip }: { trip: Trip }) {
  const [codigos, setCodigos] = useState(false)
  const [msg, setMsg] = useState('')
  const [link, setLink] = useState('')
  const partilhar = async (dados: ShareData, copia: string, aviso: string) => {
    setMsg('')
    if (navigator.share) {
      try { await navigator.share(dados); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(copia); setMsg(aviso) } catch { setLink(copia) }
  }
  const texto = () => {
    const t = textoPartilha(criarPartilha(trip, { codigos }))
    void partilhar({ title: trip.titulo, text: t }, t, 'Plano copiado: cola no WhatsApp ou no e-mail.')
  }
  const ligacao = async () => {
    setLink('')
    const url = await linkPartilha(criarPartilha(trip, { codigos }))
    await partilhar({ title: trip.titulo, url }, url, `Link copiado (${url.length} caracteres).`)
  }
  const pdf = async () => {
    setMsg('A criar o PDF…')
    try {
      const { buildFullPdf } = await import('@/lib/export/pdfFull')
      const blob = await buildFullPdf(trip)
      const nome = `${trip.titulo.replace(/[^\w-]+/g, '_')}.pdf`
      const ficheiro = new File([blob], nome, { type: 'application/pdf' })
      if (navigator.canShare?.({ files: [ficheiro] })) {
        try { await navigator.share({ title: trip.titulo, files: [ficheiro] }); setMsg(''); return } catch (e) { if ((e as Error).name === 'AbortError') return setMsg('') }
      }
      downloadBlob(blob, nome)
      setMsg('PDF descarregado.')
    } catch (e) {
      setMsg(`Não foi possível criar o PDF: ${(e as Error).message}`)
    }
  }
  return (
    <Card className="space-y-2">
      <h2 className="font-semibold">Partilhar com quem viaja contigo</h2>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={texto}><Share2 size={16} />Partilhar plano</Button>
        <Button variant="secondary" onClick={() => void ligacao()}><Link2 size={16} />Link só de leitura</Button>
        <Button variant="secondary" onClick={() => void pdf()}><FileText size={16} />PDF</Button>
      </div>
      <label className="flex items-center gap-2 text-sm font-normal"><input type="checkbox" className="!w-auto" checked={codigos} onChange={(e) => setCodigos(e.target.checked)} />Incluir os códigos de reserva no texto e no link</label>
      <p className="text-xs text-slate-500">O link leva o plano dentro do próprio endereço (não há servidor): quem o tiver consegue lê-lo, e não se atualiza quando mudas o plano. Não inclui ficheiros, despesas nem preços.</p>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {link && <input readOnly aria-label="Link para copiar" value={link} onFocus={(e) => e.target.select()} />}
    </Card>
  )
}
