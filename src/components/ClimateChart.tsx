import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthClimate } from '@/lib/apis/openMeteo'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

export default function ClimateChart({ clima }: { clima: MonthClimate[] }) {
  const data = clima.map((c) => ({ mes: MESES[c.mes - 1], 'Máx. (°C)': c.tMax, 'Mín. (°C)': c.tMin, 'Chuva (mm)': c.chuvaMm }))
  return (
    <div>
      <div role="img" aria-label="Gráfico do clima médio mensal: temperaturas máxima e mínima e precipitação" style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
            <XAxis dataKey="mes" />
            <YAxis yAxisId="t" unit="°" />
            <YAxis yAxisId="c" orientation="right" unit="mm" />
            <Tooltip />
            <Legend />
            <Bar yAxisId="c" dataKey="Chuva (mm)" fill="#d5b87f" opacity={0.6} />
            <Line yAxisId="t" type="monotone" dataKey="Máx. (°C)" stroke="#ea580c" strokeWidth={2} />
            <Line yAxisId="t" type="monotone" dataKey="Mín. (°C)" stroke="#6b7a8f" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer">Ver em tabela</summary>
        <table className="mt-2 w-full text-left">
          <thead><tr><th>Mês</th><th>Máx.</th><th>Mín.</th><th>Chuva</th><th>Dias de chuva</th></tr></thead>
          <tbody>{clima.map((c) => <tr key={c.mes}><td>{MESES[c.mes - 1]}</td><td>{c.tMax}°</td><td>{c.tMin}°</td><td>{c.chuvaMm} mm</td><td>{c.diasChuva}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  )
}
