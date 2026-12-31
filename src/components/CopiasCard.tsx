import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Card } from './ui/Card'
import { Button } from './ui/Button'
import { formatDate } from '@/lib/format'
import { atualizarCopiaAutomatica, copiaAutomaticaSuportada, desligarCopiaAutomatica, escolherFicheiroCopia, retomarCopiaAutomatica, useEstadoCopia } from '@/lib/copias'
import { useSettings } from '@/store/settingsStore'

/** Definições: proteção dos dados e cópia de segurança automática. */
export default function CopiasCard() {
  const ultimaCopia = useSettings((s) => s.settings.ultimaCopia)
  const estado = useEstadoCopia()
  const [protegido, setProtegido] = useState<boolean>()
  const [erro, setErro] = useState('')
  useEffect(() => {
    let vivo = true
    navigator.storage?.persisted?.().then((p) => vivo && setProtegido(p)).catch(() => undefined)
    void atualizarCopiaAutomatica()
    return () => { vivo = false }
  }, [])
  const hash = useLocation().hash
  const tituloRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (hash === '#copias') tituloRef.current?.scrollIntoView?.({ behavior: 'smooth' }) }, [hash])
  const suportada = copiaAutomaticaSuportada()
  const escolher = async () => {
    setErro('')
    try { await escolherFicheiroCopia() } catch (e) { if ((e as Error).name !== 'AbortError') setErro((e as Error).message) }
  }
  return (
    <Card className="space-y-3" >
      <h2 ref={tituloRef} id="copias" className="flex scroll-mt-32 items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-gold" />Cópias de segurança</h2>
      <p className="text-sm">As viagens ficam guardadas só neste browser.{' '}
        {protegido === true ? 'O browser foi autorizado a guardá-las de forma permanente (não as apaga por falta de espaço).'
          : protegido === false ? 'O browser ainda não garante que as guarda de forma permanente: instalar a app ajuda, e faz cópias de vez em quando.' : ''}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">Última cópia: {ultimaCopia ? formatDate(ultimaCopia) : 'nunca'}. Para uma cópia manual, usa «Exportar» em «As minhas viagens».</p>
      {suportada ? (
        <div className="space-y-2">
          <p className="text-sm"><strong>Cópia automática</strong>: escolhe um ficheiro (por exemplo, numa pasta do Google Drive ou do OneDrive no computador) e a app atualiza-o sozinha sempre que mudas uma viagem.</p>
          {estado.estado === 'ok' && <p role="status" className="text-sm text-green-700 dark:text-green-400">Ligada: «{estado.ficheiro}»{estado.em ? `, atualizada em ${formatDate(estado.em)}` : ''}.</p>}
          {estado.estado === 'permissao' && <p role="status" className="text-sm text-amber-700 dark:text-amber-300">Em pausa: o browser pede autorização para escrever em «{estado.ficheiro}».</p>}
          {estado.estado === 'erro' && <p role="alert" className="text-sm text-red-600">Não foi possível escrever em «{estado.ficheiro}»: {estado.erro}</p>}
          <div className="flex flex-wrap gap-2">
            {estado.estado === 'permissao' && <Button onClick={() => void retomarCopiaAutomatica()}>Retomar cópia</Button>}
            <Button variant={estado.estado === 'desligada' ? 'primary' : 'secondary'} onClick={() => void escolher()}>{estado.estado === 'desligada' ? 'Ligar cópia automática' : 'Escolher outro ficheiro'}</Button>
            {estado.estado !== 'desligada' && <Button variant="secondary" onClick={() => void desligarCopiaAutomatica()}>Desligar</Button>}
          </div>
        </div>
      ) : <p className="text-sm text-slate-500 dark:text-slate-400">A cópia automática para um ficheiro só existe no Chrome e no Edge do computador.</p>}
      {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
    </Card>
  )
}
