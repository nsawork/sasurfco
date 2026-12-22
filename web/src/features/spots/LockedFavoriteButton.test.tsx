import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LockedFavoriteButton } from './LockedFavoriteButton'

function LoginSpy() {
  const location = useLocation()
  return <p>login, volta para {(location.state as { from: string }).from}</p>
}

describe('LockedFavoriteButton', () => {
  it('sem login: tocar na estrela com cadeado abre o login e guarda a volta para o mesmo pico', async () => {
    render(
      <MemoryRouter initialEntries={['/ondas?spot=maresias']}>
        <Routes>
          <Route path="/ondas" element={<LockedFavoriteButton className="grid" starClassName="size-4" />} />
          <Route path="/entrar" element={<LoginSpy />} />
        </Routes>
      </MemoryRouter>,
    )

    await userEvent.setup().click(screen.getByRole('button', { name: 'Entre na sua conta para favoritar' }))

    expect(screen.getByText('login, volta para /ondas?spot=maresias')).toBeTruthy()
  })
})
