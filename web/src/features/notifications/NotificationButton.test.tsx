import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithAuth } from '../../test/renderWithAuth'
import { NotificationButton } from './NotificationButton'

describe('NotificationButton', () => {
  it('mostra quantos avisos novos existem', async () => {
    const authRequest = vi.fn().mockResolvedValue({ count: 3 })
    renderWithAuth(<NotificationButton />, { authRequest })

    const link = await screen.findByRole('link', { name: 'Notificações: 3 novas' })
    expect(link.getAttribute('href')).toBe('/notificacoes')
    expect(link.textContent).toBe('3')
    expect(link.className).toContain('has-new') // o sino balança
    expect(authRequest).toHaveBeenCalledWith('/api/me/notifications/unread-count')
  })

  it('acima de 99 mostra "99+"', async () => {
    renderWithAuth(<NotificationButton />, { authRequest: vi.fn().mockResolvedValue({ count: 150 }) })
    expect((await screen.findByRole('link', { name: /150 novas/ })).textContent).toBe('99+')
  })

  it('sem aviso novo: sem número e sem balançar', async () => {
    const authRequest = vi.fn().mockResolvedValue({ count: 0 })
    renderWithAuth(<NotificationButton />, { authRequest })
    await waitFor(() => expect(authRequest).toHaveBeenCalled())

    const link = screen.getByRole('link', { name: 'Notificações' })
    expect(link.textContent).toBe('')
    expect(link.className).not.toContain('has-new')
  })

  it('não aparece (nem pergunta ao servidor) para quem não entrou', () => {
    const authRequest = vi.fn()
    renderWithAuth(<NotificationButton />, { state: { status: 'anonymous' }, authRequest })

    expect(screen.queryByRole('link')).toBeNull()
    expect(authRequest).not.toHaveBeenCalled()
  })
})
