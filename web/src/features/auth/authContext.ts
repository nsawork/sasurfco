import { createContext, useContext } from 'react'
import type { apiRequest } from '../../lib/api'

/** Espelha o CurrentUserDto da API. */
export interface CurrentUser {
  id: string
  email: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface AuthResponse {
  accessToken: string
  accessTokenExpiresAtUtc: string
  user: CurrentUser
}

export interface RegisterData {
  email: string
  password: string
  username: string
  displayName: string
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: CurrentUser }

type RequestOptions = Omit<NonNullable<Parameters<typeof apiRequest>[1]>, 'token'>

export interface AuthContextValue {
  state: AuthState
  login(email: string, password: string): Promise<void>
  register(data: RegisterData): Promise<void>
  logout(): Promise<void>
  /** Chamada autenticada: envia o token e, se ele expirou, renova uma vez e repete. */
  authRequest<T>(path: string, options?: RequestOptions): Promise<T>
  updateUser(changes: Partial<CurrentUser>): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>.')
  return value
}
