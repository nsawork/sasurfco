import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api'
import { renderWithAuth } from '../../test/renderWithAuth'
import { LoginPage } from './LoginPage'

async function fillAndSubmit(password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com')
  await user.type(screen.getByLabelText('Senha'), password)
  await user.click(screen.getByRole('button', { name: /entrar/i }))
}

describe('LoginPage', () => {
  it('senha errada: mostra a mensagem da API em português e continua na tela', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, 'E-mail ou senha inválidos.'))
    renderWithAuth(<LoginPage />, { state: { status: 'anonymous' }, login })

    await fillAndSubmit('senha-errada')

    expect(await screen.findByText('E-mail ou senha inválidos.')).toBeTruthy()
    expect(login).toHaveBeenCalledWith('ana@exemplo.com', 'senha-errada')
    expect(screen.queryByText('Meu perfil')).toBeNull()
  })

  it('sem conexão: mostra um aviso genérico', async () => {
    renderWithAuth(<LoginPage />, { state: { status: 'anonymous' }, login: vi.fn().mockRejectedValue(new TypeError('falhou')) })
    await fillAndSubmit('qualquer123')
    expect(await screen.findByText('Não foi possível entrar.')).toBeTruthy()
  })

  it('senha certa: entra e vai para o perfil', async () => {
    renderWithAuth(<LoginPage />, { state: { status: 'anonymous' }, login: vi.fn().mockResolvedValue(undefined) })
    await fillAndSubmit('certa1234')
    expect(await screen.findByText('Meu perfil')).toBeTruthy()
  })
})
