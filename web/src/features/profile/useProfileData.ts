import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { Session, SessionAuthor, SessionPage } from '../sessions/sessionApi'
import type { Spot } from '../spots/useSpots'

export interface UserStats {
  sessions: number
  spotsVisited: number
  followers: number
  following: number
  friends: number
}

export interface Relationship {
  isMe: boolean
  following: boolean
  followsMe: boolean
  friendship: 'none' | 'pendingSent' | 'pendingReceived' | 'friends'
  friendRequestId: string | null
}

export interface FriendRequest {
  id: string
  from: SessionAuthor
  createdAtUtc: string
}

interface ProfileData {
  key: string
  stats: UserStats | null
  sessions: Session[]
  relationship: Relationship | null
  requests: FriendRequest[]
  /** Praias favoritas da pessoa (aba Praias). */
  favorites: Spot[]
}

/**
 * Dados do perfil que vêm das sessões e da parte social: números, sessões, relação comigo e pedidos de amizade.
 * reload() busca de novo depois de uma ação (seguir, aceitar amizade...).
 */
export function useProfileData(username: string, isOwner: boolean) {
  const { state, authRequest } = useAuth()
  const [version, setVersion] = useState(0)
  const [data, setData] = useState<ProfileData | null>(null)
  const key = `${username}|${state.status}|${version}`

  useEffect(() => {
    if (state.status === 'loading') return
    const loggedIn = state.status === 'authenticated'
    Promise.all([
      authRequest<UserStats>(`/api/profiles/${username}/stats`),
      authRequest<SessionPage>(`/api/profiles/${username}/sessions?pageSize=30`),
      !isOwner ? authRequest<Relationship>(`/api/users/${username}/relationship`) : Promise.resolve(null),
      isOwner && loggedIn ? authRequest<FriendRequest[]>('/api/me/friend-requests') : Promise.resolve([]),
      authRequest<Spot[]>(`/api/profiles/${username}/favorites`),
    ]).then(
      ([stats, page, relationship, requests, favorites]) => setData({ key, stats, sessions: page.items, relationship, requests, favorites }),
      () => setData({ key, stats: null, sessions: [], relationship: null, requests: [], favorites: [] }),
    )
  }, [key, username, isOwner, state.status, authRequest])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  // Enquanto busca de novo, mantém os dados anteriores na tela (sem piscar).
  return { data, loading: data?.key !== key, reload }
}
