import { Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import { CRITERIOS, type CompareDestino } from '@/lib/schemas/compare'

const CORES = ['#8c6a2e', '#ea580c', '#16a34a', '#9333ea', '#db2777']

export default function CompareRadar({ destinos }: { destinos: CompareDestino[] }) {
  const data = CRITERIOS.map((c) => {
    const row: Record<string, string | number> = { criterio: c.label.replace(' (10 = mais barato)', '') }
    destinos.forEach((d) => { row[d.nome] = d[c.key].nota })
    return row
  })
  return (
    <div role="img" aria-label="Gráfico radar com as notas de cada destino por critério" style={{ height: 380 }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid />
          <PolarAngleAxis dataKey="criterio" tick={{ fontSize: 11 }} />
          <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
          {destinos.map((d, i) => (
            <Radar key={d.nome} name={d.nome} dataKey={d.nome} stroke={CORES[i % CORES.length]} fill={CORES[i % CORES.length]} fillOpacity={0.15} isAnimationActive={false} />
          ))}
          <Tooltip />
          <Legend />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}
