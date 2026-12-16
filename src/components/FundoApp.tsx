import Paisagem from './Paisagem'
import fundo from '@/assets/fundo.jpg'

/** Fundo da app: lago de montanha no topo que se dissolve no creme (ou no castanho-café, no tema escuro). */
export default function FundoApp() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-slate-50 dark:bg-slate-950">
      <div className="absolute inset-x-0 top-0 h-[90vh] [mask-image:linear-gradient(to_bottom,black_30%,transparent)]">
        <Paisagem semente="fundo" noite className="opacity-90" />
        <img src={fundo} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" style={{ animation: 'ken 60s ease-in-out infinite alternate' }} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-slate-50/55 via-slate-50/88 to-slate-50 dark:from-slate-950/45 dark:via-slate-950/80 dark:to-slate-950" />
    </div>
  )
}
