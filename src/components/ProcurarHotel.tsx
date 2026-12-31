import { useId, useState, type FormEvent } from 'react'
import { Check, Search } from 'lucide-react'
import DeepLinkButtons from './DeepLinkButtons'
import PrecosPorSite from './PrecosPorSite'
import { Button } from './ui/Button'
import { Field } from './ui/Field'
import { patchTrip } from '@/lib/db'
import { mapsSearchUrl, safeHttpsUrl, tripAdvisorUrl } from '@/lib/deeplinks'
import { noitesDa, procurarEscolha, quartosDa } from '@/lib/escolhas'
import { formatMoney } from '@/lib/format'
import { midMoney } from '@/lib/money'
import { mesmaCoisa } from '@/lib/nomes'
import { linkDoPreco, melhorPreco, precosDoHotel, rotuloSite, urlsDoHotel } from '@/lib/precos'
import type { Hotel } from '@/lib/schemas/hotels'
import type { Escolha, Trip } from '@/lib/types'

/** Hotel da lista gerada com este nome (tolerante a maiúsculas, acentos e palavras a mais). */
export function hotelNaLista(hoteis: Hotel[], nome: string): Hotel | undefined {
  const n = nome.trim().toLowerCase()
  if (n.length < 3) return undefined
  return hoteis.find((h) => mesmaCoisa(h.nome, nome)) ?? hoteis.find((h) => h.nome.toLowerCase().includes(n))
}

/** Procurar um hotel à mão: abre-o nos sites de reserva com as datas da viagem e junta-o às «Minhas escolhas». */
export default function ProcurarHotel({ trip, hoteis = [], onVer }: { trip: Trip; hoteis?: Hotel[]; onVer?: (nome: string) => void }) {
  const lista = useId()
  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('')
  const [noites, setNoites] = useState(noitesDa(trip))
  const [link, setLink] = useState('')
  const [notas, setNotas] = useState('')
  const [erro, setErro] = useState('')
  const [msg, setMsg] = useState('')

  const q = nome.trim()
  const naLista = hotelNaLista(hoteis, q)
  const jaEscolhido = q.length >= 3 ? procurarEscolha(trip, naLista?.nome ?? q) : undefined
  const urls = urlsDoHotel(trip, naLista?.nome ?? q)
  const comparado = q.length >= 3 ? melhorPreco(precosDoHotel(trip, naLista?.nome ?? q)) : undefined
  const valor = preco.trim() === '' ? undefined : Number(preco.replace(',', '.'))

  const adicionar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(''); setMsg('')
    if (q.length < 2) return setErro('Escreve o nome do hotel.')
    if (valor != null && (!Number.isFinite(valor) || valor < 0)) return setErro('O preço tem de ser um número igual ou superior a 0.')
    if (jaEscolhido) return setMsg(`«${jaEscolhido.nome}» já está nas tuas escolhas.`)
    const linkOk = safeHttpsUrl(link.trim())
    // Na lista da app e sem preço: usa a estimativa (ajustável depois em «Minhas escolhas»).
    const usarComparado = valor == null ? comparado : undefined
    const estimado = naLista && valor == null && !usarComparado ? naLista.precoMedioNoite : undefined
    const nova: Escolha = {
      id: crypto.randomUUID(), categoria: 'hotel', nome: naLista?.nome ?? q, origem: naLista ? 'sugerida' : 'manual',
      preco: valor ?? usarComparado?.valor ?? Math.round(midMoney(estimado) ?? 0), moeda: estimado ? estimado.moeda : trip.moeda, precoAjustado: valor != null || !!usarComparado,
      ...(usarComparado ? { precoDoSite: true } : {}),
      unidade: 'noite', quantidade: Math.max(1, noites || 1), link: linkOk ?? linkDoPreco(urls, usarComparado),
      ...(notas.trim() ? { notas: notas.trim() } : {}), reservado: false, criadaEm: new Date().toISOString(),
    }
    await patchTrip(trip.id, (t) => ({ escolhas: [...(t.escolhas ?? []), nova] }))
    setMsg(`«${naLista?.nome ?? q}» adicionado às tuas escolhas.${valor == null && !naLista && !usarComparado ? ' Indica o preço em «Minhas escolhas» quando o souberes.' : ''}`)
    setNome(''); setPreco(''); setLink(''); setNotas('')
  }

  return (
    <section aria-labelledby="procurar-hotel" className="vidro space-y-3 rounded-2xl p-4">
      <div>
        <h3 id="procurar-hotel" className="flex items-center gap-2 font-semibold"><Search size={17} />Procurar um hotel</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">Já tens um hotel em vista? Escreve o nome, vê o preço nos sites de reserva com as tuas datas e junta-o às tuas escolhas.</p>
      </div>
      <form onSubmit={(e) => void adicionar(e)} aria-label="Procurar um hotel" className="space-y-3">
        <Field label="Nome do hotel">
          <input value={nome} onChange={(e) => { setNome(e.target.value); setMsg('') }} list={lista} autoComplete="off" placeholder={`Ex.: Hotel Vera Cruz, ${trip.destino}`} />
        </Field>
        <datalist id={lista}>{hoteis.map((h) => <option key={h.nome} value={h.nome} />)}</datalist>

        {q.length >= 3 && (
          <>
            {naLista && (
              <p className="text-sm">Este hotel está na lista da app ({formatMoney(Math.round(midMoney(naLista.precoMedioNoite) ?? 0), naLista.precoMedioNoite.moeda)}/noite, estimativa).
                {onVer && <> <button type="button" className="font-medium text-sky-700 underline dark:text-sky-400" onClick={() => onVer(naLista.nome)}>Ver na lista</button></>}</p>
            )}
            <PrecosPorSite trip={trip} nome={naLista?.nome ?? q} moeda={naLista?.precoMedioNoite.moeda ?? trip.moeda} />
            <DeepLinkButtons links={[
              { id: 't', label: 'TripAdvisor', url: tripAdvisorUrl(`${q} ${trip.destino}`) },
              { id: 'm', label: 'Mapa', url: mapsSearchUrl(`${q}, ${trip.destino}`) },
            ]} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`Preço por noite (${trip.moeda})`} hint={valor ? `Total: ${formatMoney(Math.round(valor * Math.max(1, noites || 1) * quartosDa(trip)), trip.moeda)} (${quartosDa(trip)} quarto(s))` : comparado ? `Vazio = usa o mais barato que registaste (${formatMoney(Math.round(comparado.valor), trip.moeda)}, ${rotuloSite(comparado.site)})` : naLista ? 'Vazio = usa a estimativa da app' : 'Opcional: podes indicá-lo depois'}>
                <input inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="Ex.: 85" />
              </Field>
              <Field label="Noites"><input type="number" min={1} value={noites} onChange={(e) => setNoites(Number(e.target.value))} /></Field>
              <Field label="Ligação da reserva (opcional, https)"><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Cola aqui o link do Booking, Trivago…" /></Field>
              <Field label="Notas (opcional)"><input value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ex.: quarto com vista, pequeno-almoço incluído" /></Field>
            </div>
          </>
        )}
        {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
        {jaEscolhido
          ? <p className="flex items-center gap-1.5 text-sm text-green-700 dark:text-green-400"><Check size={16} />«{jaEscolhido.nome}» já está nas tuas escolhas.</p>
          : <Button type="submit" disabled={q.length < 2}>Adicionar às minhas escolhas</Button>}
        {msg && <p role="status" className="text-sm text-green-700 dark:text-green-400">{msg}</p>}
      </form>
    </section>
  )
}
