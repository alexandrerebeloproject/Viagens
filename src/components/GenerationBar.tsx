import { Link } from 'react-router-dom'
import { confirmar } from '@/lib/dialogs'
import { Loader2, Rocket, X } from 'lucide-react'
import { Button } from './ui/Button'
import { usePedidosRestantes } from './CustoIA'
import { PEDIDOS_POR_GERACAO } from '@/lib/usage'
import { PASSOS } from '@/lib/orchestrator'
import { emFaltaOuAntigos } from '@/lib/summary'
import type { Trip } from '@/lib/types'
import { planoVazio, useAGerar, useGeneration } from '@/store/generationStore'
import { useSettings } from '@/store/settingsStore'

const nome = (k: string) => PASSOS.find((p) => p.key === k)?.label ?? k

/** Botão «Gerar tudo»: gera o que falta (ou está desatualizado) em todas as abas, um módulo de cada vez. */
export function GerarTudoButton({ trip, pausaMs }: { trip: Trip; pausaMs?: number }) {
  const apiKey = useSettings((s) => s.settings.apiKey)
  const aGerar = useAGerar(trip.id).length > 0
  const gerarTudo = useGeneration((g) => g.gerarTudo)
  const faltam = emFaltaOuAntigos(trip)
  const restam = usePedidosRestantes()
  const custo = (faltam || PASSOS.length) * PEDIDOS_POR_GERACAO
  const conta = restam == null ? '' : ` ≈ ${custo} pedidos; restam ≈ ${restam} hoje.`
  return (
    <Button disabled={!apiKey.trim() || aGerar} title={!apiKey.trim() ? 'Falta a chave de API' : (faltam ? `Gera ${faltam} módulo(s) por fazer ou desatualizado(s).` : 'Está tudo gerado: volta a gerar tudo.') + conta}
      onClick={async () => {
        const refazer = faltam === 0
        if (refazer && !(await confirmar(`Está tudo gerado. Isto volta a gerar os ${PASSOS.length} módulos (cerca de ${PASSOS.length * 2} pedidos à IA, o que pode esgotar a quota gratuita do dia) e substitui o que existe, incluindo edições manuais. Continuar?`))) return
        // Avisa antes de começar se a quota de hoje não chegar para tudo.
        else if (restam != null && restam < custo && !(await confirmar(`Gerar tudo usa ≈ ${custo} pedidos e só restam ≈ ${restam} hoje: alguns módulos podem ficar por fazer. Continuar?`))) return
        void gerarTudo(trip, { refazer, pauseMs: pausaMs })
      }}>
      <Rocket size={16} />{faltam === 0 ? 'Refazer tudo' : 'Gerar tudo'}
    </Button>
  )
}

/** Faixa visível em todas as abas enquanto algo está a gerar (não desaparece ao mudar de aba). */
export default function GenerationBar({ trip }: { trip: Trip }) {
  const aGerar = useAGerar(trip.id)
  const plano = useGeneration((g) => g.planos[trip.id]) ?? planoVazio
  const modulos = useGeneration((g) => g.modulos)
  const cancelarPlano = useGeneration((g) => g.cancelarPlano)
  const cancelarModulo = useGeneration((g) => g.cancelarModulo)
  const roteiro = useGeneration((g) => g.roteiros[trip.id])
  const cancelarRoteiro = useGeneration((g) => g.cancelarRoteiro)
  if (roteiro?.running) return (
    <div role="status" aria-label="Geração em curso" className="flex flex-wrap items-center justify-between gap-2 vidro rounded-2xl border-gold/40 p-3 text-sm text-slate-800 dark:text-gold-soft">
      <span className="flex items-center gap-2"><Loader2 className="animate-spin" size={16} />A gerar o roteiro: {roteiro.msg || 'a iniciar…'}</span>
      <Button variant="secondary" onClick={() => cancelarRoteiro(trip.id)}><X size={16} />Cancelar</Button>
    </div>
  )
  if (!aGerar.length && !plano.running) return null
  const feitos = plano.prog ? PASSOS.filter((p) => ['feito', 'ja_existia'].includes(plano.prog?.[p.key]?.estado ?? '')).length : 0
  const msg = plano.running
    ? `A gerar tudo (${feitos}/${PASSOS.length}): ${plano.msg || 'a iniciar…'}`
    : `A gerar ${aGerar.map(nome).join(', ')}: ${modulos[`${trip.id}:${aGerar[0]}`]?.progress || 'a iniciar…'}`
  return (
    <div role="status" aria-label="Geração em curso" className="flex flex-wrap items-center justify-between gap-2 vidro rounded-2xl border-gold/40 p-3 text-sm text-slate-800 dark:text-gold-soft">
      <span className="flex items-center gap-2"><Loader2 className="animate-spin" size={16} />{msg}</span>
      <span className="flex items-center gap-3">
        {plano.running && <Link className="underline" to={`/viagem/${trip.id}/concierge`}>Ver passos</Link>}
        <Button variant="secondary" onClick={() => { if (plano.running) cancelarPlano(trip.id); else aGerar.forEach((k) => cancelarModulo(trip.id, k)) }}><X size={16} />Cancelar</Button>
      </span>
    </div>
  )
}
