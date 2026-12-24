import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError, apiRequest } from '../../lib/api'
import { AuthContext, type AuthContextValue, type AuthResponse, type AuthState, type RegisterData } from './authContext'

// Uma renovação por vez: se várias partes do app pedirem ao mesmo tempo, todas esperam a mesma.
// (O backend gira o refresh token a cada uso; duas renovações paralelas derrubariam a sessão.)
let refreshInFlight: Promise<AuthResponse | null> | null = null

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Renova o login sem desistir à toa:
 * - servidor demorando ou sem rede: tenta de novo até 3 vezes (o servidor grátis pode estar acordando);
 * - 401 uma vez: tenta mais uma (outra renovação quase junta pode ter acabado de gravar o token novo no cookie).
 * Só depois disso a pessoa vai para a tela de login.
 */
async function renewWithRetry(): Promise<AuthResponse | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await apiRequest<AuthResponse>('/api/auth/refresh', { method: 'POST' })
    } catch (error) {
      const loggedOut = error instanceof ApiError && error.status === 401
      if (loggedOut ? attempt >= 1 : attempt >= 3) return null
      await wait(loggedOut ? 800 : 1500 * (attempt + 1))
    }
  }
}

function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= renewWithRetry().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

/**
 * Guarda o login. O access token fica só na memória (nunca no localStorage, onde um script
 * malicioso poderia lê-lo). Ao abrir o app, a sessão é restaurada pelo cookie HttpOnly.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const tokenRef = useRef<string | null>(null)

  const applySession = useCallback((session: AuthResponse | null) => {
    tokenRef.current = session?.accessToken ?? null
    setState(session ? { status: 'authenticated', user: session.user } : { status: 'anonymous' })
  }, [])

  useEffect(() => {
    refreshSession().then(applySession)
  }, [applySession])

  // Estável (não muda a cada login/logout), para as páginas poderem usar em useEffect sem buscar de novo.
  const authRequest = useCallback(
    async <T,>(path: string, options: Parameters<AuthContextValue['authRequest']>[1] = {}): Promise<T> => {
      try {
        return await apiRequest<T>(path, { ...options, token: tokenRef.current })
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error
        const session = await refreshSession()
        applySession(session)
        if (!session) throw error
        return apiRequest<T>(path, { ...options, token: session.accessToken })
      }
    },
    [applySession],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      state,

      async login(email, password) {
        applySession(await apiRequest<AuthResponse>('/api/auth/login', { method: 'POST', body: { email, password } }))
      },

      async register(data: RegisterData) {
        applySession(await apiRequest<AuthResponse>('/api/auth/register', { method: 'POST', body: data }))
      },

      async logout() {
        try {
          await apiRequest('/api/auth/logout', { method: 'POST' })
        } finally {
          applySession(null)
        }
      },

      authRequest,

      updateUser(changes) {
        setState((current) =>
          current.status === 'authenticated' ? { ...current, user: { ...current.user, ...changes } } : current,
        )
      },
    }),
    [state, applySession, authRequest],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
