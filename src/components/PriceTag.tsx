import type { Money } from '@/lib/types'
import { formatMoney } from '@/lib/format'

export function formatMoneyRange(m: Pick<Money, 'min' | 'max' | 'moeda'>): string {
  if (m.min === m.max || m.max === 0) return formatMoney(m.min, m.moeda)
  return `${formatMoney(m.min, m.moeda)} – ${formatMoney(m.max, m.moeda)}`
}

export default function PriceTag({ money }: { money: Money }) {
  return (
    <span className="whitespace-nowrap font-medium" title={money.nota}>
      {formatMoneyRange(money)}
      <span className="ml-1 text-xs font-normal text-slate-500">(estimativa)</span>
    </span>
  )
}
