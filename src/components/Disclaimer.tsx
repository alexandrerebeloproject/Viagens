import { Info } from 'lucide-react'

export default function Disclaimer({ children }: { children?: string }) {
  return (
    <p role="note" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
      <Info size={14} className="mt-0.5 shrink-0" />
      <span>{children ?? 'Valores e informações são estimativas obtidas de fontes públicas e podem estar desatualizados. Confirma sempre preços, horários e requisitos de documentação nos sites oficiais antes de reservar.'}</span>
    </p>
  )
}
