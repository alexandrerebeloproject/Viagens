import { useLiveQuery } from 'dexie-react-hooks'
import { estimar, lerUso, limitesEfetivos, PEDIDOS_POR_GERACAO } from '@/lib/usage'
import { useSettings } from '@/store/settingsStore'

/** Pedidos que ainda restam hoje (estimativa; só para o Gemini, que tem limite diário). */
export function usePedidosRestantes(): number | undefined {
  const settings = useSettings((s) => s.settings)
  const uso = useLiveQuery(() => lerUso(), [])
  if (settings.provider !== 'gemini' || !uso) return undefined
  return estimar(uso, limitesEfetivos(settings), settings.pesquisaWeb !== false).pedidosRestantes
}

/** «Usa ≈ 2 pedidos · restam ≈ 40 hoje». */
export default function CustoIA({ geracoes = 1 }: { geracoes?: number }) {
  const restam = usePedidosRestantes()
  if (restam == null) return null
  const custo = geracoes * PEDIDOS_POR_GERACAO
  return <p className={restam < custo ? 'text-xs text-amber-700 dark:text-amber-400' : 'text-xs text-slate-500'}>Usa ≈ {custo} pedidos à IA · restam ≈ {restam} hoje{restam < custo ? ' (pode não chegar)' : ''}.</p>
}
