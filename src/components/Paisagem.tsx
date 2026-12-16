import { useId } from 'react'

const TEMAS = [
  { ceu: ['#ffd9a8', '#ff9a6b', '#c75b7a'], sol: '#fff2cf', a: '#7d4b7a', b: '#47396b', c: '#2a2a55' }, // pôr do sol
  { ceu: ['#bde7ff', '#7fc8e8', '#3fa1c2'], sol: '#ffffff', a: '#2c8aa6', b: '#1d6a86', c: '#0f4a66' }, // mar
  { ceu: ['#d9f2d0', '#9fd9a8', '#4fae8e'], sol: '#fffbe0', a: '#2f8f78', b: '#1f6b5e', c: '#124a45' }, // floresta
  { ceu: ['#ffe2b8', '#f6b36b', '#d9774a'], sol: '#fff6e0', a: '#b8593b', b: '#8f3f33', c: '#5e2a2e' }, // deserto
  { ceu: ['#c9d3ff', '#8e9bf0', '#5a58b8'], sol: '#f5f0ff', a: '#4a4a9e', b: '#33337a', c: '#20204f' }, // crepúsculo
]
const NOITE = { ceu: ['#0b0d2e', '#171a4a', '#2a2a6b'], sol: '#e8ecff', a: '#2a3162', b: '#1a2048', c: '#0d112e' }

const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h }

/** Ilustração de paisagem (montanhas, sol e nuvens) em SVG: fundo quando não há foto. Determinística por `semente`. */
export default function Paisagem({ semente, className = '', noite = false }: { semente: string; className?: string; noite?: boolean }) {
  const h = hash(semente || 'viagens')
  const t = noite ? NOITE : TEMAS[h % TEMAS.length]
  const id = useId().replace(/:/g, '')
  const sx = 20 + (h % 60)
  const pico = (base: number, n: number, amp: number, seed: number) => {
    let d = `M0 ${base}`
    for (let i = 0; i <= n; i++) { const x = (i / n) * 100; const y = base - amp * (0.35 + 0.65 * Math.abs(Math.sin(seed + i * 1.7))); d += ` L${x.toFixed(1)} ${y.toFixed(1)}` }
    return d + ' L100 100 L0 100 Z'
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={`absolute inset-0 h-full w-full ${className}`}>
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.ceu[0]} /><stop offset=".55" stopColor={t.ceu[1]} /><stop offset="1" stopColor={t.ceu[2]} /></linearGradient>
        <radialGradient id={`s${id}`}><stop offset="0" stopColor={t.sol} stopOpacity="1" /><stop offset="1" stopColor={t.sol} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#c${id})`} />
      <circle cx={sx} cy="38" r="26" fill={`url(#s${id})`} opacity=".7" />
      <circle cx={sx} cy="38" r="7" fill={t.sol} />
      <g fill="#fff" opacity=".55" style={{ animation: 'drift 18s ease-in-out infinite alternate' }}>
        <ellipse cx="22" cy="22" rx="12" ry="2.6" /><ellipse cx="30" cy="20" rx="8" ry="2.2" />
        <ellipse cx="74" cy="30" rx="13" ry="2.8" /><ellipse cx="82" cy="28" rx="7" ry="2" />
      </g>
      {noite && <g fill="#fff">{Array.from({ length: 36 }, (_, i) => <circle key={i} cx={(i * 37 + h) % 100} cy={(i * 17 + (h >> 2)) % 55} r={0.18 + (i % 3) * 0.1} opacity={0.4 + (i % 4) * 0.15} style={{ animation: `fade-in ${2 + (i % 4)}s ease-in-out ${i % 5}s infinite alternate` }} />)}</g>}
      <path d={pico(78, 9, 34, h % 7)} fill={t.a} opacity=".85" />
      <path d={pico(88, 8, 30, (h >> 3) % 7)} fill={t.b} />
      <path d={pico(100, 7, 24, (h >> 5) % 7)} fill={t.c} />
    </svg>
  )
}
