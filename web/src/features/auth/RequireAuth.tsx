import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from './authContext'

/** Só mostra o conteúdo para quem está logado; os outros vão para /entrar e voltam depois. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const location = useLocation()

  // Conferindo o login (é rapidinho): só o fundo, sem texto piscando no meio da tela.
  if (state.status === 'loading') return <div className="h-full" aria-busy="true" />
  if (state.status === 'anonymous') {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  }
  return children
}
