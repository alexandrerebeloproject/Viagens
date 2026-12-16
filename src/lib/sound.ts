import { create } from 'zustand'

/** Sons curtos e suaves gerados em tempo real (sem ficheiros). Podem ser desligados. */
const KEY = 'viagens:som'
const lerAtivo = () => { try { return localStorage.getItem(KEY) !== 'off' } catch { return true } }

export const useSom = create<{ ativo: boolean; alternar: () => void }>((set, get) => ({
  ativo: lerAtivo(),
  alternar: () => { const v = !get().ativo; try { localStorage.setItem(KEY, v ? 'on' : 'off') } catch { /* sem storage */ } set({ ativo: v }); if (v) tocar('toque') },
}))

type Som = 'toque' | 'abrir' | 'sucesso' | 'erro'
const NOTAS: Record<Som, [number, number, number][]> = {
  // [frequência Hz, início s, duração s]
  toque: [[640, 0, 0.06]],
  abrir: [[420, 0, 0.07], [560, 0.05, 0.09]],
  sucesso: [[523, 0, 0.09], [784, 0.08, 0.14]],
  erro: [[300, 0, 0.1], [240, 0.09, 0.16]],
}
let ctx: AudioContext | undefined

export function tocar(som: Som, volume = 0.05) {
  if (!useSom.getState().ativo || typeof window === 'undefined') return
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime
    for (const [f, ini, dur] of NOTAS[som]) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t0 + ini)
      g.gain.exponentialRampToValueAtTime(volume, t0 + ini + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur)
      o.connect(g).connect(ctx.destination)
      o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02)
    }
  } catch { /* o som nunca deve estragar a app */ }
}

/** Toque em botões, links e separadores (delegação global; ignora o que está desativado). */
export function iniciarSomDeToque(): () => void {
  const f = (e: PointerEvent) => {
    const el = (e.target as HTMLElement | null)?.closest?.('button, a[href], [role="tab"], summary, label:has(input[type="checkbox"])')
    if (!el || (el as HTMLButtonElement).disabled) return
    tocar('toque')
  }
  document.addEventListener('pointerdown', f, { passive: true })
  return () => document.removeEventListener('pointerdown', f)
}
