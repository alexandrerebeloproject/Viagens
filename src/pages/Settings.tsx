import { useState } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { useSettings } from '@/store/settingsStore'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { listGeminiModels, testGeminiConnection } from '@/lib/gemini-ping'
import { listAnthropicModels, testAnthropicConnection } from '@/lib/anthropic-ping'
import { FORNECEDORES, trocarFornecedor } from '@/lib/providers'
import type { Settings as S } from '@/lib/types'
import { MODELO_IMAGEM, chaveGemini } from '@/lib/capa'

export default function Settings() {
  const { settings, update } = useSettings()
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)
  const [testing, setTesting] = useState(false)
  const [show, setShow] = useState(false)
  const [models, setModels] = useState<string[]>(FORNECEDORES[settings.provider].sugeridos)
  const [loadingModels, setLoadingModels] = useState(false)

  const loadModels = async () => {
    setLoadingModels(true)
    const r = await (settings.provider === 'anthropic' ? listAnthropicModels : listGeminiModels)(settings.apiKey)
    setLoadingModels(false)
    if (r.ok && r.models.length) setModels(r.models)
    setStatus({ ok: r.ok, message: r.message })
  }

  return (
    <div className="max-w-xl space-y-4">
      <PageHeader sobretitulo="Ajustes" titulo="Definições">A chave de API e as preferências ficam só neste navegador.</PageHeader>
      <Card className="space-y-4">
        <h2 className="font-semibold">Motor de IA</h2>
        <Field label="Fornecedor">
          <select value={settings.provider} onChange={(e) => {
            const novo = e.target.value as S['provider']
            void update(trocarFornecedor(settings, novo)); setModels(FORNECEDORES[novo].sugeridos); setStatus(null)
          }}>
            {Object.entries(FORNECEDORES).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
          </select>
        </Field>
        <Field label="Chave de API" hint={`Fica guardada só neste dispositivo e é enviada apenas ao fornecedor escolhido. Obtém uma em ${FORNECEDORES[settings.provider].chaveUrl}.`}>
          <div className="flex gap-2">
            <input type={show ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={settings.apiKey} onChange={(e) => void update({ apiKey: e.target.value })} placeholder={settings.provider === 'anthropic' ? 'sk-ant-…' : 'AIza…'} />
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
          <span><strong>Pesquisa na web</strong> ({settings.provider === 'anthropic' ? 'ferramenta web_search da Anthropic, com custo por pesquisa' : 'Google Search'}). Dá fontes e dados recentes, mas tem uma quota própria, mais apertada. Se aparecer "limite atingido", desliga esta opção: a app usa só o conhecimento do modelo, sem fontes, e os preços podem estar desatualizados.</span>
        </label>
        <div className="flex items-center gap-3">
          <Button type="button" disabled={testing} onClick={async () => { setTesting(true); setStatus(await (settings.provider === 'anthropic' ? testAnthropicConnection : testGeminiConnection)(settings.apiKey, settings.model)); setTesting(false) }}>
            {testing ? 'A testar…' : 'Testar ligação'}
          </Button>
          {status && <span role="status" className={status.ok ? 'text-sm text-green-600' : 'text-sm text-red-600'}>{status.message}</span>}
        </div>
      </Card>
      <Card className="space-y-4">
        <h2 className="font-semibold">Capas das viagens com IA</h2>
        <label className="flex items-start gap-2 text-sm font-normal">
          <input type="checkbox" className="mt-1" checked={settings.capasIA !== false} onChange={(e) => void update({ capasIA: e.target.checked })} />
          <span><strong>Criar a capa ao criar uma viagem</strong>: uma fotografia ao pôr do sol que junta os monumentos mais conhecidos das cidades a visitar. Podes também criar ou refazer a capa no menu «⋯» de cada viagem.</span>
        </label>
        <Field label="Gerador de imagens">
          <select value={settings.geradorCapas ?? 'pollinations'} onChange={(e) => void update({ geradorCapas: e.target.value as 'pollinations' | 'gemini' })}>
            <option value="pollinations">Pollinations: gratuito, sem chave</option>
            <option value="gemini">Gemini: usa a tua chave da Google (pode ter custos)</option>
          </select>
        </Field>
        {settings.geradorCapas === 'gemini' && (
          <Field label="Modelo de imagem do Gemini" hint={`Por omissão: ${MODELO_IMAGEM}. O plano gratuito da Google pode não incluir imagens.${chaveGemini(settings) ? '' : ' Ainda não tens nenhuma chave do Gemini guardada.'}`}>
            <input value={settings.modeloImagem ?? ''} placeholder={MODELO_IMAGEM} onChange={(e) => void update({ modeloImagem: e.target.value })} />
          </Field>
        )}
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
            <option value="sistema">Sistema</option><option value="claro">Claro</option><option value="escuro">Escuro (noite)</option>
          </select>
        </Field>
      </Card>
    </div>
  )
}
