import { useEffect, useId, useState } from 'react'
import { sugerirCidades } from '@/lib/apis/photon'

/** Campo de cidade com sugestões (evita erros de escrita no destino). Sem rede, funciona como um campo normal. */
export default function CidadeInput({ value, onChange, placeholder, ...rest }: { value: string; onChange: (v: string) => void; placeholder?: string; 'aria-label'?: string }) {
  const id = useId()
  const [opcoes, setOpcoes] = useState<string[]>([])
  useEffect(() => {
    const q = value.trim()
    if (q.length < 3 || opcoes.includes(value)) return
    const ctrl = new AbortController()
    const t = setTimeout(() => { sugerirCidades(q, ctrl.signal).then(setOpcoes).catch(() => undefined) }, 400)
    return () => { clearTimeout(t); ctrl.abort() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} list={id} autoComplete="off" {...rest} />
      <datalist id={id}>{opcoes.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  )
}
