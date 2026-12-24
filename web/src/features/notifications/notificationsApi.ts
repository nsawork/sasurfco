import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { WindKind } from '../forecast/forecastApi'
import type { SessionAuthor } from '../sessions/sessionApi'

export type NotificationType =
  | 'sessionLiked'
  | 'sessionCommented'
  | 'commentReplied'
  | 'commentLiked'
  | 'sessionScored'
  | 'newFollower'
  | 'friendRequest'
  | 'friendAccepted'
  | 'seaAlert'
  | 'achievement'

export type SeaAlertKind = 'bestOfDay' | 'overOneMeter' | 'uaradeiComing' | 'uaradeiToday'

/** Espelha o NotificationDto da API. */
export interface AppNotification {
  id: string
  type: NotificationType
  actor: SessionAuthor | null
  /** Curtidas juntas: "Bia e mais 3". */
  othersCount: number
  sessionId: string | null
  sessionSpotName: string | null
  sessionPhotoUrl: string | null
  commentId: string | null
  commentText: string | null
  score: number | null
  seaAlert: {
    spotSlug: string
    spotName: string
    timeUtc: string
    waveHeightM: number
    windKind: WindKind | null
    windSpeedKmh: number | null
    /** Qual alerta: o diário (melhor hora de amanhã), "Passou de 1 metrão!" ou os de Uaradei. */
    kind: SeaAlertKind
  } | null
  /** Nova conquista (só em achievement): qual e o nome. */
  achievement: { id: string; title: string } | null
  createdAtUtc: string
  isRead: boolean
}

export interface NotificationList {
  items: AppNotification[]
  unreadCount: number
}

/** Avisa os botões para buscarem o contador de novo (ex.: depois de abrir a lista, que marca tudo como lido). */
export const NOTIFICATIONS_CHANGED = 'notifications:changed'

/** De quanto em quanto tempo o botão pergunta ao servidor se chegou aviso novo. */
const POLL_MS = 60_000

/**
 * Quantos avisos não lidos eu tenho (0 se não estiver logado). Pergunta ao servidor a cada minuto,
 * quando a aba volta a ficar visível e quando a lista avisa que mudou.
 */
export function useUnreadCount() {
  const { state, authRequest } = useAuth()
  const [count, setCount] = useState(0)
  const loggedIn = state.status === 'authenticated'

  useEffect(() => {
    if (!loggedIn) return
    let alive = true
    const load = () => {
      if (document.visibilityState !== 'visible') return
      authRequest<{ count: number }>('/api/me/notifications/unread-count')
        .then((r) => alive && setCount(r.count))
        .catch(() => {}) // sem rede: tenta de novo na próxima volta
    }
    load()
    const timer = window.setInterval(load, POLL_MS)
    document.addEventListener('visibilitychange', load)
    window.addEventListener(NOTIFICATIONS_CHANGED, load)
    return () => {
      alive = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
      window.removeEventListener(NOTIFICATIONS_CHANGED, load)
    }
  }, [loggedIn, authRequest])

  return loggedIn ? count : 0
}
