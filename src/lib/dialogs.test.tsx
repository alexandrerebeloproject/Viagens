import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import DialogHost from '@/components/DialogHost'
import { avisar, confirmar } from './dialogs'
import { nomeParaFoto } from './foto'
import { useSom } from './sound'

describe('janelas da app', () => {
  it('confirmar mostra a janela da app (não a do browser) e devolve a escolha', async () => {
    const nativo = vi.spyOn(window, 'confirm')
    render(<DialogHost />)
    let r!: Promise<boolean>
    act(() => { r = confirmar('Apagar "X"?') })
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Apagar "X"?')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await r).toBe(true)
    act(() => { r = confirmar('Outra?') })
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(await r).toBe(false)
    expect(nativo).not.toHaveBeenCalled()
  })
  it('Esc cancela e avisar fecha com OK', async () => {
    render(<DialogHost />)
    let r!: Promise<boolean>
    act(() => { r = confirmar('Continuar?') })
    await screen.findByRole('alertdialog')
    await userEvent.keyboard('{Escape}')
    expect(await r).toBe(false)
    let a!: Promise<void>
    act(() => { a = avisar('Feito') })
    await userEvent.click(await screen.findByRole('button', { name: 'OK' }))
    await a
  })
})

describe('foto e sons', () => {
  it('usa só o nome da cidade para procurar a foto', () => {
    expect(nomeParaFoto('Roma, Itália')).toBe('Roma')
    expect(nomeParaFoto('Milão → Veneza')).toBe('Milão')
  })
  it('os sons podem ser desligados e lembram a escolha', () => {
    useSom.setState({ ativo: true }); useSom.getState().alternar()
    expect(useSom.getState().ativo).toBe(false); expect(localStorage.getItem('viagens:som')).toBe('off')
    useSom.getState().alternar(); expect(useSom.getState().ativo).toBe(true)
  })
})
