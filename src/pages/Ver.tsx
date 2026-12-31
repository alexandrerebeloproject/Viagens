import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { Card } from '@/components/ui/Card'
import { descodificar, type Partilha } from '@/lib/partilha'
import { mapsSearchUrl } from '@/lib/deeplinks'

/** Plano recebido por link: só de leitura, não grava nada neste dispositivo. */
export default function Ver() {
  const { dados = '' } = useParams()
  const [res, setRes] = useState<{ dados: string; p?: Partilha; erro?: string }>()
  useEffect(() => {
    let vivo = true
    descodificar(dados).then((p) => vivo && setRes({ dados, p })).catch((e: Error) => vivo && setRes({ dados, erro: e.message }))
    return () => { vivo = false }
  }, [dados])
  if (res?.dados !== dados) return <p role="status">A abrir o plano…</p>
  if (!res.p) return <p role="alert">{res.erro}</p>
  const p = res.p
  return (
    <div className="space-y-4">
      <PageHeader sobretitulo="Plano partilhado" titulo={p.titulo}>{p.rota}{p.datas ? ` · ${p.datas}` : ''} · só de leitura.</PageHeader>
      {p.dias.map((d, n) => (
        <Card key={n} className="space-y-2">
          <h2 className="font-semibold">{d.d}</h2>
          <ul className="space-y-2 text-sm">
            {d.i.map((x, i) => (
              <li key={i}>
                <p className="font-medium">{x.h && <span className="mr-2 font-mono">{x.h}</span>}{x.u ? <a href={x.u} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted">{x.t}</a> : x.t}</p>
                {x.l && <p className="text-slate-500"><a href={mapsSearchUrl(x.l)} target="_blank" rel="noopener noreferrer" className="underline">{x.l}</a></p>}
                {x.r && <p>Reserva: <strong className="font-mono">{x.r}</strong></p>}
              </li>
            ))}
          </ul>
        </Card>
      ))}
      {!p.dias.length && <Card><p className="text-sm">Este plano está vazio.</p></Card>}
    </div>
  )
}
