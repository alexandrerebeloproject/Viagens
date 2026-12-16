/** Janelas da própria app (em vez das do browser). Sem a janela montada (ex.: testes), usa as do browser. */
export interface PedidoDialogo { tipo: 'confirmar' | 'avisar'; mensagem: string; titulo?: string; perigo: boolean; resolve: (v: boolean) => void }

let anfitriao: ((p: PedidoDialogo) => void) | null = null
export const registarAnfitriao = (f: ((p: PedidoDialogo) => void) | null) => { anfitriao = f }

const PERIGO = /apagar|remover|substitui|apaga|refazer|volta a gerar/i

export function confirmar(mensagem: string, opts: { titulo?: string; perigo?: boolean } = {}): Promise<boolean> {
  if (!anfitriao) return Promise.resolve(window.confirm(mensagem))
  return new Promise((resolve) => anfitriao!({ tipo: 'confirmar', mensagem, titulo: opts.titulo, perigo: opts.perigo ?? PERIGO.test(mensagem), resolve }))
}

export function avisar(mensagem: string, titulo?: string): Promise<void> {
  if (!anfitriao) { window.alert(mensagem); return Promise.resolve() }
  return new Promise((resolve) => anfitriao!({ tipo: 'avisar', mensagem, titulo, perigo: false, resolve: () => resolve() }))
}
