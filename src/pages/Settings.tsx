import { useState } from 'react'
import { useSettings } from '@/store/settingsStore'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { listGeminiModels, testGeminiConnection } from '@/lib/gemini-ping'
import type { Settings as S } from '@/lib/types'

const SUGGESTED = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-pro-latest']

export default function Settings() {
  const { settings, update } = useSettings()
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)
  const [testing, setTesting] = useState(false)
  const [show, setShow] = useState(false)
  const [models, setModels] = useState<string[]>(SUGGESTED)
  const [loadingModels, setLoadingModels] = useState(false)

  const loadModels = async () => {
    setLoadingModels(true)
    const r = await listGeminiModels(settings.apiKey)
    setLoadingModels(false)
    if (r.ok && r.models.length) setModels(r.models)
    setStatus({ ok: r.ok, message: r.message })
  }

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Definições</h1>
      <Card className="space-y-4">
        <h2 className="font-semibold">Motor de IA</h2>
        <Field label="Fornecedor">
          <select value={settings.provider} onChange={(e) => void update({ provider: e.target.value as S['provider'] })}>
            <option value="gemini">Google Gemini (nível gratuito)</option>
          </select>
        </Field>
        <Field label="Chave de API" hint="Fica guardada só neste dispositivo. Obtém uma gratuita em aistudio.google.com → Get API key.">
          <div className="flex gap-2">
            <input type={show ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={settings.apiKey} onChange={(e) => void update({ apiKey: e.target.value })} placeholder="AIza…" />
            <Button type="button" variant="secondary" onClick={() => setShow((s) => !s)}>{show ? 'Ocultar' : 'Mostrar'}</Button>
          </div>
        </Field>
        <Field label="Modelo" hint="Carrega a lista para ver os modelos que a tua chave pode usar. '-latest' aponta sempre para a versão atual.">
          <div className="flex gap-2">
            <input list="models" value={settings.model} onChange={(e) => void update({ model: e.target.value })} />
            <Button type="button" variant="secondary" disabled={loadingModels} onClick={() => void loadModels()}>{loadingModels ? 'A carregar…' : 'Carregar modelos'}</Button>
          </div>
          <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
        </Field>
        <label className="flex items-start gap-2 text-sm font-normal">
          <input type="checkbox" className="mt-1" checked={settings.pesquisaWeb} onChange={(e) => void update({ pesquisaWeb: e.target.checked })} />
          <span><strong>Pesquisa na web</strong> (Google Search). Dá fontes e dados recentes, mas tem uma quota gratuita própria, mais apertada. Se aparecer "limite atingido", desliga esta opção: a app usa só o conhecimento do modelo, sem fontes, e os preços podem estar desatualizados.</span>
        </label>
        <div className="flex items-center gap-3">
          <Button type="button" disabled={testing} onClick={async () => { setTesting(true); setStatus(await testGeminiConnection(settings.apiKey, settings.model)); setTesting(false) }}>
            {testing ? 'A testar…' : 'Testar ligação'}
          </Button>
          {status && <span role="status" className={status.ok ? 'text-sm text-green-600' : 'text-sm text-red-600'}>{status.message}</span>}
        </div>
      </Card>
      <Card className="space-y-4">
        <h2 className="font-semibold">Preferências</h2>
        <Field label="Moeda preferida">
          <select value={settings.moedaPreferida} onChange={(e) => void update({ moedaPreferida: e.target.value })}>
            {['EUR', 'USD', 'GBP', 'BRL', 'CHF'].map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Tema">
          <select value={settings.tema} onChange={(e) => void update({ tema: e.target.value as S['tema'] })}>
            <option value="sistema">Sistema</option><option value="claro">Claro</option><option value="escuro">Escuro</option>
          </select>
        </Field>
      </Card>
    </div>
  )
}
