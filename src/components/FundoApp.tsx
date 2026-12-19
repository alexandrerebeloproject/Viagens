import Paisagem from './Paisagem'
import fundo from '@/assets/fundo.jpg'

/**
 * Fundo da app: uma fotografia em ecrã inteiro, como um cenário. No tema escuro fica em «hora azul»
 * (escurecida, com um brilho dourado no horizonte) para os painéis de vidro se destacarem; no claro dissolve-se no creme.
 */
export default function FundoApp() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-slate-50 dark:bg-slate-950">
      <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_30%,transparent)] dark:[mask-image:none]">
        <Paisagem semente="fundo" noite className="opacity-90" />
        <img src={fundo} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover brightness-[1.35] contrast-[1.05] saturate-[1.1] dark:brightness-[.55] dark:contrast-[1.1] dark:saturate-[1.2]" style={{ animation: 'ken 60s ease-in-out infinite alternate' }} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-slate-50/20 via-slate-50/75 to-slate-50 dark:from-slate-950/70 dark:via-slate-950/45 dark:to-slate-950/90" />
      <div className="absolute inset-x-0 bottom-0 hidden h-2/3 bg-[radial-gradient(ellipse_at_50%_100%,rgb(226_184_107/.18),transparent_65%)] dark:block" />
      <div className="absolute inset-x-0 top-0 hidden h-1/2 bg-[radial-gradient(ellipse_at_70%_0%,rgb(76_110_180/.22),transparent_60%)] dark:block" />
    </div>
  )
}
