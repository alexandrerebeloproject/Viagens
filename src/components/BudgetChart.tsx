import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CATEGORIA_LABEL, parcelas } from '@/lib/budget'
import type { BudgetData } from '@/lib/schemas/budget'

export default function BudgetChart({ data, moeda }: { data: BudgetData; moeda: string }) {
  const eco = parcelas(data, 'economico')
  const int = parcelas(data, 'intermedio')
  const rows = eco.map((p, i) => ({ categoria: CATEGORIA_LABEL[p.categoria] ?? p.categoria, Económico: p.valor, Intermédio: int[i].valor }))
  return (
    <div>
      <div role="img" aria-label="Gráfico de barras com o custo por categoria nos cenários económico e intermédio" style={{ height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
            <XAxis dataKey="categoria" interval={0} angle={-25} textAnchor="end" height={60} fontSize={11} />
            <YAxis unit={moeda === 'EUR' ? '€' : ` ${moeda}`} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Económico" fill="#38bdf8" isAnimationActive={false} />
            <Bar dataKey="Intermédio" fill="#0369a1" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer">Ver em tabela (% do total)</summary>
        <table className="mt-2 w-full text-left">
          <thead><tr><th>Categoria</th><th>Económico</th><th>Intermédio</th></tr></thead>
          <tbody>{eco.map((p, i) => <tr key={p.categoria}><td>{CATEGORIA_LABEL[p.categoria] ?? p.categoria}</td><td>{p.pct}%</td><td>{int[i].pct}%</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  )
}
