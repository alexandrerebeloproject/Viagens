import { useState } from 'react'
import { Link } from 'react-router-dom'
import { resumoEscolhas } from '@/lib/escolhas'
import { Download } from 'lucide-react'
import ModuleRunner from '@/components/ModuleRunner'
import Disclaimer from '@/components/Disclaimer'
import { Section, Bullets } from '@/components/Section'
import { BudgetChart } from '@/components/Lazy'
import { Button } from '@/components/ui/Button'
import { CATEGORIA_LABEL, CENARIOS, CENARIO_LABEL, compararOrcamento, converter, editarImprevistos, editarValor, imprevistos, porDia, porPessoa, subtotal, total, type Cenario } from '@/lib/budget'
import { updateModuleData } from '@/lib/db'
import { downloadBlob, downloadText } from '@/lib/download'
import { buildBudgetCsv } from '@/lib/export/csv'
import { formatMoney } from '@/lib/format'
import { budgetDef } from '@/lib/modules/budget'
import { numeroDeDias } from '@/lib/prompts/itinerary'
import type { OverviewData } from '@/lib/schemas/overview'
import type { BudgetData } from '@/lib/schemas/budget'
import type { Trip } from '@/lib/types'

const safeName = (t: Trip) => t.destino.replace(/[^\w-]+/g, '_')

function Content({ d, trip }: { d: BudgetData; trip: Trip }) {
  const [erro, setErro] = useState('')
  const [aExportar, setAExportar] = useState('')
  const pessoas = trip.perfil.adultos + trip.perfil.criancas
  const dias = numeroDeDias(trip)
  const cambio = (trip.modules.overview?.data as OverviewData | undefined)?.extras?.cambio
  const taxa = cambio && cambio.de === trip.moeda ? cambio.taxa : undefined
  const save = (fn: (x: BudgetData) => BudgetData) => updateModuleData<BudgetData>(trip.id, 'budget', fn)

  const exportar = async (tipo: 'excel' | 'pdf') => {
    setErro(''); setAExportar(tipo)
    try {
      if (tipo === 'excel') downloadBlob(await (await import('@/lib/export/excel')).buildBudgetExcel(trip, d), `${safeName(trip)}-orcamento.xlsx`)
      else downloadBlob(await (await import('@/lib/export/pdf')).buildBudgetPdf(trip, d), `${safeName(trip)}-orcamento.pdf`)
    } catch (e) { setErro(`Não foi possível exportar: ${(e as Error).message}`) } finally { setAExportar('') }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {CENARIOS.map((c: Cenario) => {
          const t = total(d, c)
          const cmp = compararOrcamento(t, trip.orcamentoTotal)
          const local = converter(t, taxa)
          return (
            <Section key={c} title={`Cenário ${CENARIO_LABEL[c].toLowerCase()}`}>
              <p className="text-2xl font-semibold" data-testid={`total-${c}`}>{formatMoney(t, trip.moeda)}</p>
              {local != null && cambio && <p className="text-xs text-slate-500">≈ {Math.round(local).toLocaleString('pt-PT')} {cambio.para}</p>}
              <p className="text-sm text-slate-500">{formatMoney(porPessoa(t, pessoas), trip.moeda)} por pessoa · {formatMoney(porDia(t, dias), trip.moeda)} por dia</p>
              {cmp.estado === 'excedido' && <p role="alert" className="text-sm font-medium text-red-600">Excede o orçamento em {formatMoney(-cmp.diferenca, trip.moeda)} ({cmp.pct}%).</p>}
              {cmp.estado === 'dentro' && <p className="text-sm font-medium text-green-700">Dentro do orçamento: sobram {formatMoney(cmp.diferenca, trip.moeda)} ({cmp.pct}% usado).</p>}
              {cmp.estado === 'sem_orcamento' && <p className="text-xs text-slate-500">Sem orçamento definido na viagem para comparar.</p>}
            </Section>
          )
        })}
      </div>

      {CENARIOS.some((c) => compararOrcamento(total(d, c), trip.orcamentoTotal).estado === 'excedido') && d.sugestoesCorte.length > 0 && (
        <Section title="Sugestões para reduzir custos">
          <ul className="space-y-1 text-sm">{d.sugestoesCorte.map((s) => <li key={s.onde}><strong>{s.onde}</strong> — poupa cerca de {formatMoney(s.poupanca, trip.moeda)}. {s.como}</li>)}</ul>
        </Section>
      )}

      {(trip.escolhas?.length ?? 0) > 0 && (() => {
        const r = resumoEscolhas(trip)
        return (
          <Section title="Com as tuas escolhas (mais realista)">
            <p className="text-2xl font-semibold" data-testid="total-escolhas">{formatMoney(r.total, trip.moeda)}</p>
            <p className="text-sm text-slate-500">{r.n} opção(ões) escolhida(s), {formatMoney(r.reservadoValor, trip.moeda)} já reservado. Os cenários acima somam tudo o que a app sugeriu; este valor só conta o que escolheste. <Link className="underline" to="../escolhas">Ver e editar as minhas escolhas</Link></p>
          </Section>
        )
      })()}

      <Section title="Tabela de custos (editável)">
        <p className="text-xs text-slate-500">Valores totais para {pessoas} pessoa(s). Altera qualquer número: os totais recalculam e a edição fica guardada.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr><th className="p-2">Categoria</th><th>Detalhe</th><th>Económico ({trip.moeda})</th><th>Intermédio ({trip.moeda})</th></tr></thead>
            <tbody>
              {d.categorias.map((x) => (
                <tr key={x.categoria} className="border-t border-slate-200 align-top dark:border-slate-700">
                  <td className="p-2 font-medium">{CATEGORIA_LABEL[x.categoria] ?? x.categoria}<span className="block text-xs font-normal text-slate-500">{x.base}</span></td>
                  <td className="pr-2 text-xs text-slate-500">Económico: {x.economico.detalhe}<br />Intermédio: {x.intermedio.detalhe}</td>
                  {CENARIOS.map((c) => (
                    <td key={c}>
                      <input type="number" min={0} step={1} className="w-28" aria-label={`${CATEGORIA_LABEL[x.categoria] ?? x.categoria} — ${CENARIO_LABEL[c]}`}
                        defaultValue={x[c].valor} key={`${x.categoria}-${c}-${x[c].valor}`}
                        onBlur={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && v !== x[c].valor) void save((cur) => editarValor(cur, x.categoria, c, v)) }} />
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-slate-200 dark:border-slate-700">
                <td className="p-2 font-medium">Subtotal</td><td />
                {CENARIOS.map((c) => <td key={c}>{formatMoney(subtotal(d, c), trip.moeda)}</td>)}
              </tr>
              <tr>
                <td className="p-2 font-medium">Imprevistos
                  <label className="ml-2 text-xs font-normal">
                    <input type="number" min={0} max={100} className="w-16" aria-label="Percentagem de imprevistos" defaultValue={d.imprevistosPct} key={d.imprevistosPct}
                      onBlur={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && v !== d.imprevistosPct) void save((cur) => editarImprevistos(cur, v)) }} /> %
                  </label>
                </td><td />
                {CENARIOS.map((c) => <td key={c}>{formatMoney(imprevistos(d, c), trip.moeda)}</td>)}
              </tr>
              <tr className="border-t-2 border-slate-400 font-semibold">
                <td className="p-2">Total</td><td />
                {CENARIOS.map((c) => <td key={c}>{formatMoney(total(d, c), trip.moeda)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Distribuição por categoria"><BudgetChart data={d} moeda={trip.moeda} /></Section>

      {d.dicasPoupanca.length > 0 && <Section title="Dicas de poupança"><Bullets items={d.dicasPoupanca} /></Section>}
      {d.pressupostos.length > 0 && <Section title="Pressupostos"><Bullets items={d.pressupostos} /></Section>}

      <Section title="Exportar">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!!aExportar} onClick={() => void exportar('excel')}><Download size={16} />{aExportar === 'excel' ? 'A preparar…' : 'Excel (.xlsx)'}</Button>
          <Button variant="secondary" disabled={!!aExportar} onClick={() => void exportar('pdf')}><Download size={16} />{aExportar === 'pdf' ? 'A preparar…' : 'PDF'}</Button>
          <Button variant="secondary" onClick={() => downloadText(buildBudgetCsv(trip, d), `${safeName(trip)}-orcamento.csv`, 'text/csv;charset=utf-8')}><Download size={16} />CSV</Button>
        </div>
        {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
      </Section>
      <Disclaimer />
    </div>
  )
}

export default function Budget({ trip }: { trip: Trip }) {
  return (
    <ModuleRunner trip={trip} def={budgetDef} title="Quanto vai custar">
      {(d) => <Content d={d} trip={trip} />}
    </ModuleRunner>
  )
}
