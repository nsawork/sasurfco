import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue, type AuthState } from '../features/auth/authContext'

export const TEST_USER = { id: 'u1', email: 'ana@exemplo.com', username: 'ana', displayName: 'Ana Ribeiro', avatarUrl: null }

/**
 * Monta uma tela dentro de um "login de mentira" e de um roteador em memória. Cada função do login é um vi.fn(),
 * então o teste decide o que ela responde e confere como foi chamada. A rota "/" mostra "Página inicial" para
 * os testes saberem quando a tela navegou para o mapa, e "/perfil" mostra "Meu perfil".
 */
export function renderWithAuth(ui: ReactNode, { state, ...overrides }: Partial<AuthContextValue> & { state?: AuthState } = {}) {
  const auth: AuthContextValue = {
    state: state ?? { status: 'authenticated', user: TEST_USER },
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    authRequest: vi.fn(),
    updateUser: vi.fn(),
    ...overrides,
  }
  const view = render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/tela']}>
        <Routes>
          <Route path="/tela" element={ui} />
          <Route path="/" element={<p>Página inicial</p>} />
          <Route path="/perfil" element={<p>Meu perfil</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  return { ...view, auth }
}
