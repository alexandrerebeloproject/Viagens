import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { useLiveQuery } from 'dexie-react-hooks'
import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { db } from '@/lib/db'
import { diaPT, estimar, limitesEfetivos, limitesPorOmissao, lerUltimosDias, msAteReposicao, ultimoMinuto, PEDIDOS_PLANEAR_TUDO, type Limites } from '@/lib/usage'
import { useSettings } from '@/store/settingsStore'
import { cn } from '@/lib/utils'

const fmt = (n: number) => n.toLocaleString('pt-PT')

function Barra({ usado, limite, rotulo }: { usado: number; limite: number; rotulo: string }) {
  const pct = limite > 0 ? Math.min(100, (usado / limite) * 100) : 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm"><span>{rotulo}</span><span className="font-medium">{fmt(usado)} / {fmt(limite)}</span></div>
      <div role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={limite} aria-valuenow={usado} className="h-2.5 overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
        <div className={cn('h-full rounded', pct >= 90 ? 'bg-red-600' : pct >= 70 ? 'bg-amber-500' : 'bg-gradient-to-r from-gold-deep to-gold')} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function duracao(ms: number) {
  const m = Math.max(0, Math.round(ms / 60000))
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}

const CAMPOS: { k: keyof Limites; rotulo: string }[] = [
  { k: 'pedidosDia', rotulo: 'Pedidos por dia' }, { k: 'pesquisasDia', rotulo: 'Pedidos com pesquisa web por dia' },
  { k: 'pedidosMin', rotulo: 'Pedidos por minuto' }, { k: 'tokensMin', rotulo: 'Tokens por minuto' },
]

export default function Quota() {
  const { settings, update } = useSettings()
  const dias = useLiveQuery(() => lerUltimosDias(7), [])
  const minuto = useLiveQuery(async () => { await db.cache.get('usage:recent'); return ultimoMinuto() }, [])
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setAgora(new Date()), 30000); return () => clearInterval(i) }, [])

  const limites = limitesEfetivos(settings)
  const hoje = dias?.[0]
  const est = hoje ? estimar(hoje, limites, settings.pesquisaWeb !== false) : undefined
  const reposicao = msAteReposicao(agora)
  const setLimite = (k: keyof Limites, v: string) => {
    const n = Number(v)
    const resto = { ...settings.quotaLimites }
    if (!v || !Number.isFinite(n) || n <= 0) delete resto[k]; else resto[k] = Math.round(n)
    void update({ quotaLimites: resto })
  }

  if (settings.provider !== 'gemini') {
    return (
      <div className="max-w-2xl space-y-3">
        <PageHeader sobretitulo="Utilização" titulo="Quota do Gemini" />
        <Card><p className="text-sm">Estás a usar o fornecedor <strong>Anthropic</strong>, que é pago por utilização e não tem esta quota gratuita. Muda para o Gemini em <Link className="underline" to="/definicoes">Definições</Link> para a acompanhar.</p></Card>
      </div>
    )
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader sobretitulo="Utilização" titulo="Quota do Gemini" />
      <p role="note" className="vidro rounded-2xl border-gold/40 p-4 text-sm text-amber-900 dark:text-gold-soft">
        A Google <strong>não permite consultar a quota restante</strong>. Estes números são a <strong>contagem do que esta app pediu neste dispositivo</strong> (o dia conta no fuso do Pacífico e repõe-se à meia-noite de lá). Se usares a mesma chave noutro sítio, não é contado aqui. Os limites são editáveis abaixo: confirma os da tua conta no{' '}
        <a className="inline-flex items-center gap-1 underline" href="https://aistudio.google.com/usage" target="_blank" rel="noopener noreferrer">AI Studio<ExternalLink size={12} aria-hidden="true" /></a>.
      </p>

      {hoje && est && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm text-slate-500">Gerações que ainda deves conseguir fazer hoje</p>
              <p className="text-4xl font-bold" data-testid="geracoes">{est.esgotado ? 0 : `≈ ${fmt(est.geracoes)}`}</p>
              <p className="text-xs text-slate-500">Uma geração (um módulo) usa ≈ 2 pedidos. «Planear tudo» usa ≈ {PEDIDOS_PLANEAR_TUDO}: dá para ≈ {fmt(est.planearTudo)} hoje.</p>
            </div>
            <div className="text-right text-sm">
              <p className="text-slate-500">Repõe-se daqui a</p>
              <p className="font-semibold">{duracao(reposicao)}</p>
              <p className="text-xs text-slate-500">às {new Date(agora.getTime() + reposicao).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })} (hora local)</p>
            </div>
          </div>
          {est.esgotado && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-100">A Google indicou que o limite diário foi atingido. Só volta a funcionar após a reposição.</p>}
          <Barra rotulo={`Pedidos hoje (${diaPT(agora)})`} usado={hoje.pedidos} limite={limites.pedidosDia} />
          <Barra rotulo="Pedidos com pesquisa web hoje" usado={hoje.pesquisas} limite={limites.pesquisasDia} />
          {minuto && <>
            <Barra rotulo="Pedidos no último minuto" usado={minuto.pedidos} limite={limites.pedidosMin} />
            <Barra rotulo="Tokens no último minuto" usado={minuto.tokens} limite={limites.tokensMin} />
          </>}
          <p className="text-sm text-slate-600 dark:text-slate-300">Tokens hoje: {fmt(hoje.tokensEntrada)} de entrada · {fmt(hoje.tokensSaida)} de saída. O nível gratuito limita os tokens <em>por minuto</em>, não por dia.</p>
          {hoje.ultimoLimite && <p className="text-xs text-slate-500">Último aviso de limite: {new Date(hoje.ultimoLimite.em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })} — {hoje.ultimoLimite.detalhe}</p>}
        </Card>
      )}

      <Card className="space-y-3">
        <h2 className="font-semibold">Limites da tua conta</h2>
        <p className="text-xs text-slate-500">Valores de referência para <code>{settings.model}</code>; muda para os que o AI Studio mostra para a tua chave (vazio = referência).</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {CAMPOS.map(({ k, rotulo }) => (
            <Field key={k} label={rotulo}>
              <input type="number" min={1} inputMode="numeric" placeholder={String(limitesPorOmissao(settings.model)[k])} value={settings.quotaLimites?.[k] ?? ''} onChange={(e) => setLimite(k, e.target.value)} />
            </Field>
          ))}
        </div>
        {settings.quotaLimites && Object.keys(settings.quotaLimites).length > 0 && <Button variant="secondary" onClick={() => void update({ quotaLimites: {} })}>Repor valores de referência</Button>}
      </Card>

      {dias && (
        <Card className="space-y-2">
          <h2 className="font-semibold">Últimos 7 dias</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left"><th className="py-1">Dia (Pacífico)</th><th>Pedidos</th><th>Com pesquisa</th><th>Tokens (entrada / saída)</th></tr></thead>
            <tbody>{dias.map((d) => <tr key={d.dia}><td className="py-1">{d.dia}</td><td>{fmt(d.pedidos)}</td><td>{fmt(d.pesquisas)}</td><td>{fmt(d.tokensEntrada)} / {fmt(d.tokensSaida)}</td></tr>)}</tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
