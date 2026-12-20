import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api'
import { renderWithAuth } from '../../test/renderWithAuth'
import { DeleteAccountSheet } from './DeleteAccountSheet'

const SUMMARY = { sessions: 12, photos: 34, comments: 1 }

/** authRequest de mentira: o resumo responde os números; o DELETE responde o que o teste pedir. */
function fakeApi(deleteResult: () => Promise<unknown> = () => Promise.resolve(undefined)) {
  const impl = (path: string, options?: { method?: string }) =>
    options?.method === 'DELETE' ? deleteResult() : path === '/api/me/data-summary' ? Promise.resolve(SUMMARY) : Promise.reject(new Error(path))
  return vi.fn().mockImplementation(impl)
}

/** A contagem agenda um segundo de cada vez (como o relógio de verdade): adianta de 1 em 1 segundo. */
async function waitCountdown() {
  for (let i = 0; i < 5; i++) await act(async () => vi.advanceTimersByTime(1000))
}

async function goToStep2() {
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }))
}

describe('DeleteAccountSheet', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('passo 1 mostra o que vai sumir, com singular e plural certos', async () => {
    renderWithAuth(<DeleteAccountSheet onCancel={vi.fn()} />, { authRequest: fakeApi() })

    expect(await screen.findByText('12')).toBeTruthy()
    expect(screen.getByText('sessões')).toBeTruthy()
    expect(screen.getByText('34')).toBeTruthy()
    expect(screen.getByText('comentário')).toBeTruthy() // 1 → singular
    expect(screen.getByLabelText('Passo 1 de 2')).toBeTruthy()
  })

  it('"Voltar" no passo 1 fecha sem apagar nada', async () => {
    const onCancel = vi.fn()
    const authRequest = fakeApi()
    renderWithAuth(<DeleteAccountSheet onCancel={onCancel} />, { authRequest })

    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }))

    expect(onCancel).toHaveBeenCalled()
    expect(authRequest).not.toHaveBeenCalledWith('/api/me', expect.anything())
  })

  it('passo 2: o botão só libera com a senha e depois da contagem de 5 s; aí apaga, sai e volta ao mapa', async () => {
    const authRequest = fakeApi()
    const { auth } = renderWithAuth(<DeleteAccountSheet onCancel={vi.fn()} />, { authRequest })
    await goToStep2()

    const button = () => screen.getByRole('button', { name: /^Apagar conta/ }) as HTMLButtonElement
    expect(button().textContent).toBe('Apagar conta (5)')
    expect(button().disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('Sua senha'), { target: { value: 'MinhaSenha123' } })
    expect(button().disabled).toBe(true) // ainda contando

    await waitCountdown()
    expect(button().textContent).toBe('Apagar conta')
    expect(button().disabled).toBe(false)

    fireEvent.click(button())

    expect(await screen.findByText('Página inicial')).toBeTruthy()
    expect(authRequest).toHaveBeenCalledWith('/api/me', { method: 'DELETE', body: { password: 'MinhaSenha123' } })
    expect(auth.logout).toHaveBeenCalled()
  })

  it('senha errada: mostra o erro e continua na tela, sem sair da conta', async () => {
    const authRequest = fakeApi(() => Promise.reject(new ApiError(400, 'Senha incorreta.')))
    const { auth } = renderWithAuth(<DeleteAccountSheet onCancel={vi.fn()} />, { authRequest })
    await goToStep2()
    fireEvent.change(screen.getByLabelText('Sua senha'), { target: { value: 'errada' } })
    await waitCountdown()

    fireEvent.click(screen.getByRole('button', { name: 'Apagar conta' }))

    expect(await screen.findByText('Senha incorreta.')).toBeTruthy()
    expect(auth.logout).not.toHaveBeenCalled()
    expect(screen.queryByText('Página inicial')).toBeNull()
  })
})
