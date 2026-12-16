import { useState } from 'react'
import { useSettings } from '@/store/settingsStore'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { testGeminiConnection } from '@/lib/gemini-ping'
import type { Settings as S } from '@/lib/types'

const MODELS = ['gemini-2.5-flash', 'gemini-2.5-pro']

export default function Settings() {
  const { settings, update } = useSettings()
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)
  const [testing, setTesting] = useState(false)
  const [show, setShow] = useState(false)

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
        <Field label="Modelo" hint="Flash: mais rápido e com mais quota. Pro: maior qualidade.">
          <input list="models" value={settings.model} onChange={(e) => void update({ model: e.target.value })} />
          <datalist id="models">{MODELS.map((m) => <option key={m} value={m} />)}</datalist>
        </Field>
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
