import { useEffect, useId, useMemo, useState } from 'react'
import { geoGraticule10, geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import type { FeatureCollection } from 'geojson'
import { geocode } from '@/lib/apis/nominatim'

export interface Ponto { nome: string; lat: number; lon: number }

const L = 1000, A = 560

/** Localiza os nomes (Nominatim, em cache); quem não for encontrado fica de fora. */
export function useCoordenadas(nomes: string[]): Ponto[] {
  const chave = nomes.join('|')
  const [res, setRes] = useState<{ chave: string; pontos: Ponto[] }>({ chave: '', pontos: [] })
  useEffect(() => {
    let vivo = true
    ;(async () => {
      const unicos = [...new Set(nomes)]
      const achados = new Map<string, Ponto>()
      for (const n of unicos) {
        try { const g = await geocode(n); if (g) achados.set(n, { nome: n, lat: g.lat, lon: g.lon }) } catch { /* sem rede */ }
      }
      if (vivo) setRes({ chave, pontos: nomes.flatMap((n) => achados.get(n) ?? []) })
    })()
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return res.chave === chave ? res.pontos : []
}

let landCache: Promise<FeatureCollection> | undefined
const carregarTerra = () => (landCache ??= import('world-atlas/land-50m.json').then((m) => {
  const topo = (m.default ?? m) as unknown as Topology
  return feature(topo, topo.objects.land) as unknown as FeatureCollection
}))

/** Caixa com folga mínima, para cidades próximas não ficarem demasiado ampliadas. */
function caixa(ps: Ponto[]) {
  if (!ps.length) return { x0: -25, x1: 45, y0: 25, y1: 65 }
  let x0 = Math.min(...ps.map((p) => p.lon)), x1 = Math.max(...ps.map((p) => p.lon))
  let y0 = Math.min(...ps.map((p) => p.lat)), y1 = Math.max(...ps.map((p) => p.lat))
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const w = Math.max((x1 - x0) * 1.5, 16), h = Math.max((y1 - y0) * 1.7, w * (A / L))
  x0 = cx - w / 2 - w * 0.5; x1 = cx + w / 2; y0 = Math.max(-80, cy - h / 2); y1 = Math.min(80, cy + h / 2)
  return { x0, x1, y0, y1 }
}

/**
 * Mapa escuro e estilizado (sem mosaicos) com o «fio» dourado que liga os pontos da viagem.
 * O desenho é todo da app: funciona offline depois da primeira carga.
 */
export default function RotaMapa({ pontos, className = '' }: { pontos: Ponto[]; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const [terra, setTerra] = useState<FeatureCollection>()
  useEffect(() => { let v = true; carregarTerra().then((t) => v && setTerra(t)).catch(() => undefined); return () => { v = false } }, [])

  const g = useMemo(() => {
    const b = caixa(pontos)
    const proj = geoMercator().fitExtent([[0, 0], [L, A]], { type: 'MultiPoint', coordinates: [[b.x0, b.y0], [b.x1, b.y1]] })
    const path = geoPath(proj)
    const xy = pontos.map((p) => proj([p.lon, p.lat])!)
    const arcos = xy.slice(1).map(([x, y], i) => {
      const [x0, y0] = xy[i]
      const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy) || 1
      const curva = Math.min(d * 0.28, 140)
      const cx = (x0 + x) / 2 + (dy / d) * -curva, cy = (y0 + y) / 2 + (dx / d) * curva - curva * 0.35
      return `M${x0.toFixed(1)} ${y0.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    return { terra: terra ? path(terra) : null, grat: path(geoGraticule10()), xy, arcos }
  }, [pontos, terra])

  const fim = g.xy[g.xy.length - 1]
  return (
    <svg role="img" aria-label={pontos.length > 1 ? `Mapa da rota ${pontos.map((p) => p.nome).join(' → ')}` : 'Mapa'} viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="xMidYMid slice" className={className}>
      <defs>
        <radialGradient id={`m${uid}`} cx="60%" cy="50%" r="80%"><stop offset="0" stopColor="#4a3a2b" /><stop offset=".55" stopColor="#2a2118" /><stop offset="1" stopColor="#15110c" /></radialGradient>
        <linearGradient id={`f${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={L} y2="0"><stop offset="0" stopColor="#ffb34d" stopOpacity="0" /><stop offset=".35" stopColor="#ff9d2e" /><stop offset=".8" stopColor="#ffe29a" /><stop offset="1" stopColor="#fff6dc" /></linearGradient>
        <radialGradient id={`d${uid}`}><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".7" stopColor="#ffb34d" stopOpacity=".18" /><stop offset="1" stopColor="#ffb34d" stopOpacity=".05" /></radialGradient>
        <filter id={`b${uid}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" /></filter>
        <filter id={`l${uid}`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <rect width={L} height={A} fill={`url(#m${uid})`} />
      {g.grat && <path d={g.grat} fill="none" stroke="#d9c39a" strokeOpacity=".16" strokeDasharray="2 7" />}
      {g.terra && <>
        <path d={g.terra} fill="#3b2f23" stroke="#e0c898" strokeOpacity=".45" strokeWidth="1.1" strokeLinejoin="round" />
        <path d={g.terra} fill="none" stroke="#f0dcb0" strokeOpacity=".18" strokeWidth="5" filter={`url(#l${uid})`} />
      </>}
      {g.arcos.map((d, i) => (
        <g key={d}>
          <path d={d} fill="none" stroke="#ff9d2e" strokeWidth="9" strokeLinecap="round" opacity=".5" filter={`url(#b${uid})`} pathLength={1} strokeDasharray="1" style={{ animation: `traco 2.4s ${i * 1.1}s cubic-bezier(.4,0,.2,1) both` }} />
          <path d={d} fill="none" stroke={`url(#f${uid})`} strokeWidth="3" strokeLinecap="round" pathLength={1} strokeDasharray="1" style={{ animation: `traco 2.4s ${i * 1.1}s cubic-bezier(.4,0,.2,1) both` }} />
          <circle r="4.5" fill="#fff" filter={`url(#l${uid})`}><animateMotion dur="2.4s" begin={`${i * 1.1}s`} fill="freeze" path={d} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".4 0 .2 1" /></circle>
        </g>
      ))}
      {g.xy.map(([x, y], i) => i < g.xy.length - 1 || g.xy.length === 1 ? (
        <g key={`p${i}`}>
          <circle cx={x} cy={y} r="14" fill="#ffb34d" opacity=".25" style={{ animation: 'pulso 2.6s ease-out infinite', transformOrigin: `${x}px ${y}px` }} />
          <circle cx={x} cy={y} r="5" fill="#ffd89a" stroke="#fff" strokeWidth="1.5" />
          <text x={x - 6} y={y + 30} fill="#fbf3e2" fontSize="17" fontWeight="600" style={{ paintOrder: 'stroke' }} stroke="#120e09" strokeWidth="4" strokeLinejoin="round">{pontos[i].nome}</text>
        </g>
      ) : null)}
      {fim && g.xy.length > 1 && (
        <g style={{ animation: 'fade-in .6s 2s both' }}>
          <circle cx={fim[0]} cy={fim[1]} r="26" fill={`url(#d${uid})`} stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
          <circle cx={fim[0]} cy={fim[1]} r="34" fill="none" stroke="#ffd89a" strokeOpacity=".5" style={{ animation: 'pulso 2.6s ease-out infinite', transformOrigin: `${fim[0]}px ${fim[1]}px` }} />
          <path transform={`translate(${fim[0] - 11} ${fim[1] - 11}) scale(.92)`} d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" fill="#fff" />
          <text x={fim[0] + 36} y={fim[1] + 6} fill="#fff" fontSize="19" fontWeight="700" stroke="#120e09" strokeWidth="4" strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>{pontos[pontos.length - 1].nome}</text>
        </g>
      )}
    </svg>
  )
}
