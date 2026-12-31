import { useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from './ui/Button'
import { patchTrip } from '@/lib/db'
import { registarOfertas } from '@/lib/precos'
import { impedimento, mesmoHotel, porQuartoNoite, precosTrivago, type ResultadoTrivago } from '@/lib/trivago'
import type { Trip } from '@/lib/types'

const guardar = (tripId: string, nome: string, r: ResultadoTrivago) =>
  patchTrip(tripId, (t) => registarOfertas(t, nome, r.ofertas.map(({ total, ...o }) => ({ ...o, valor: porQuartoNoite(total, t) }))))

/** O preço depende das idades das crianças, que a viagem não pede em mais lado nenhum. */
export function IdadesCriancas({ trip }: { trip: Trip }) {
  const n = trip.perfil.criancas
  const [erro, setErro] = useState(false)
  if (!n) return null
  const gravar = (txt: string) => {
    const idades = txt.split(/[^\d]+/).filter(Boolean).map(Number)
    const ok = idades.length === n && idades.every((i) => i <= 17)
    setErro(!ok && txt.trim() !== '')
    if (ok) void patchTrip(trip.id, () => ({ idadesCriancas: idades }))
  }
  return (
    <label className="block text-xs">Idade(s) da(s) {n} criança(s), separadas por vírgulas
      <input type="text" inputMode="numeric" defaultValue={trip.idadesCriancas?.join(', ') ?? ''} placeholder="Ex.: 5, 9" className="!w-40 !px-2 !py-1 !text-xs"
        onBlur={(e) => gravar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
      {erro && <span role="alert" className="block text-red-600">Escreve {n} idade(s), de 0 a 17.</span>}
    </label>
  )
}

type Estado = { fase: 'parado' | 'a-buscar' } | { fase: 'erro'; msg: string } | { fase: 'feito' | 'duvida'; r: ResultadoTrivago }

/** Vai buscar os preços deste hotel e preenche o quadro. */
export function BuscarPrecos({ trip, nome, moeda }: { trip: Trip; nome: string; moeda: string }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'parado' })
  const falta = impedimento(trip)
  const usar = async (r: ResultadoTrivago) => { await guardar(trip.id, nome, r); setEstado({ fase: 'feito', r }) }
  const buscar = async () => {
    setEstado({ fase: 'a-buscar' })
    try {
      const r = await precosTrivago(trip, nome, moeda)
      if (mesmoHotel(nome, r.hotel, trip.destino)) await usar(r)
      else setEstado({ fase: 'duvida', r })
    } catch (e) {
      setEstado({ fase: 'erro', msg: (e as Error).message })
    }
  }
  return (
    <div className="space-y-1">
      {trip.perfil.criancas > 0 && trip.idadesCriancas?.length !== trip.perfil.criancas && <IdadesCriancas trip={trip} />}
      <Button type="button" variant="secondary" disabled={!!falta || estado.fase === 'a-buscar'} onClick={() => void buscar()} title="Envia o nome do hotel, as datas e o número de pessoas à trivago">
        <Search size={14} aria-hidden="true" />{estado.fase === 'a-buscar' ? 'A buscar…' : 'Buscar preços'}
      </Button>
      {falta && <p className="text-xs text-slate-500 dark:text-slate-400">{falta}</p>}
      {estado.fase === 'erro' && <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">{estado.msg}</p>}
      {estado.fase === 'feito' && <p role="status" className="text-xs text-slate-500 dark:text-slate-400">Preços via trivago para «{estado.r.hotel}» ({estado.r.local}).</p>}
      {estado.fase === 'duvida' && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-400">A trivago encontrou «{estado.r.hotel}» ({estado.r.local}), que pode não ser o mesmo hotel.{' '}
          <button type="button" className="font-medium underline" onClick={() => void usar(estado.r)}>É este: usar os preços</button></p>
      )}
    </div>
  )
}

/** O mesmo para vários hotéis, um de cada vez. */
export function BuscarTodos({ trip, nomes, moeda }: { trip: Trip; nomes: string[]; moeda: string }) {
  const [progresso, setProgresso] = useState('')
  const [resumo, setResumo] = useState('')
  const falta = impedimento(trip)
  const correr = async () => {
    setResumo('')
    const semPreco: string[] = []
    let erro = ''
    for (const [i, nome] of nomes.entries()) {
      setProgresso(`A buscar ${i + 1} de ${nomes.length}…`)
      try {
        const r = await precosTrivago(trip, nome, moeda)
        if (mesmoHotel(nome, r.hotel, trip.destino)) await guardar(trip.id, nome, r)
        else semPreco.push(nome)
      } catch (e) {
        erro = (e as Error).message
        semPreco.push(nome)
      }
    }
    setProgresso('')
    if (nomes.length && semPreco.length === nomes.length && erro) return setResumo(erro)
    setResumo(`Preços de ${nomes.length - semPreco.length} de ${nomes.length} hotéis.${semPreco.length ? ` Sem preços: ${semPreco.join(', ')} (tenta em cada um).` : ''}`)
  }
  return (
    <section aria-label="Preços reais" className="vidro space-y-2 rounded-2xl p-4">
      <h3 className="font-semibold">Preços reais para as tuas datas</h3>
      <IdadesCriancas trip={trip} />
      <Button type="button" disabled={!!falta || !!progresso || !nomes.length} onClick={() => void correr()}>
        <Search size={15} aria-hidden="true" />{progresso || `Buscar preços dos ${nomes.length} hotéis`}
      </Button>
      <p className="text-xs text-slate-500 dark:text-slate-400">{falta ?? 'Os preços vêm da trivago (Booking.com e outros sites). Envia o nome de cada hotel, as datas e o número de pessoas. Confirma no site antes de reservar.'}</p>
      {resumo && <p role="status" className="text-sm">{resumo}</p>}
    </section>
  )
}
