import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CATEGORIA_LABEL } from '@/lib/budget'

const CORES = ['#8c6a2e', '#d5b87f', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#7b705e', '#ec4899']

export function GastoDonut({ dados, moeda }: { dados: { nome: string; valor: number }[]; moeda: string }) {
  const rows = dados.map((d) => ({ name: CATEGORIA_LABEL[d.nome] ?? d.nome, value: d.valor }))
  return (
    <div role="img" aria-label="Gráfico circular: gasto previsto por categoria" style={{ height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} isAnimationActive={false}>
            {rows.map((_, i) => <Cell key={i} fill={CORES[i % CORES.length]} />)}
          </Pie>
          <Tooltip formatter={(v) => `${v} ${moeda}`} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function DiasBarras({ dados, moeda }: { dados: { dia: string; custo: number; deslocacaoMin: number }[]; moeda: string }) {
  return (
    <div role="img" aria-label="Gráficos de barras: custo e tempo de deslocação por dia" style={{ height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
          <XAxis dataKey="dia" />
          <YAxis yAxisId="c" unit={moeda === 'EUR' ? '€' : ''} />
          <YAxis yAxisId="m" orientation="right" unit=" min" />
          <Tooltip />
          <Legend />
          <Bar yAxisId="c" dataKey="custo" name={`Custo por pessoa (${moeda})`} fill="#8c6a2e" isAnimationActive={false} />
          <Bar yAxisId="m" dataKey="deslocacaoMin" name="Deslocações (min)" fill="#f59e0b" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
