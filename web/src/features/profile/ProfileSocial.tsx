import { Check, Clock, UserPlus, UserRoundCheck, Waves } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { cloudinaryResized, formatScore, timeAgo, type Session } from '../sessions/sessionApi'
import type { FriendRequest, Relationship } from './useProfileData'

/** Grade com as sessões (foto de capa, pico e nota). */
export function SessionGrid({ sessions, columns = 3 }: { sessions: Session[]; columns?: 2 | 3 }) {
  return (
    <div className={`grid gap-2 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-3 lg:grid-cols-5'}`}>
      {sessions.map((s) => (
        <Link key={s.id} to={`/sessoes/${s.id}`} className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-abyss">
          {s.photoUrls[0] ? (
            <img src={cloudinaryResized(s.photoUrls[0], 400)} alt={`Sessão em ${s.spot.name}`} loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
          ) : (
            <span className="grid size-full place-items-center bg-[radial-gradient(120%_80%_at_50%_30%,#0c4a6e,#04121f)]">
              <Waves className="size-8 text-sky-300/50" />
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-abyss/90 to-transparent px-2 pt-6 pb-1.5 text-left">
            <span className="block truncate text-xs font-bold">{s.spot.name}</span>
            <span className="block text-[10px] text-white/60">{timeAgo(s.createdAtUtc)}</span>
          </span>
          {s.scoreAverage != null && (
            <span className="absolute top-1.5 right-1.5 rounded-lg border border-sky-400 bg-abyss/85 px-1.5 py-0.5 font-display text-[11px] font-bold text-sky-50 tabular-nums">
              {formatScore(s.scoreAverage)}
            </span>
          )}
          {s.visibility === 'private' && (
            <span className="absolute top-1.5 left-1.5 rounded-md bg-abyss/85 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">só eu</span>
          )}
        </Link>
      ))}
    </div>
  )
}

/** Praias visitadas (das sessões carregadas), com quantas vezes. */
export function SpotsVisited({ sessions }: { sessions: Session[] }) {
  const counts = new Map<string, { name: string; region: string; slug: string; count: number }>()
  for (const s of sessions) {
    const item = counts.get(s.spot.slug) ?? { ...s.spot, count: 0 }
    item.count++
    counts.set(s.spot.slug, item)
  }
  const list = [...counts.values()].sort((a, b) => b.count - a.count)
  return (
    <ul className="space-y-2">
      {list.map((spot) => (
        <li key={spot.slug}>
          <Link to={`/ondas?spot=${spot.slug}`} className="flex items-center justify-between rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3 hover:bg-white/10">
            <span>
              <span className="block text-sm font-bold">{spot.name}</span>
              <span className="block text-xs text-white/55">{spot.region}</span>
            </span>
            <span className="text-sm font-semibold text-sky-200">
              {spot.count} {spot.count === 1 ? 'sessão' : 'sessões'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Pedidos de amizade recebidos, para aceitar ou recusar. */
export function FriendRequests({ requests, onChanged }: { requests: FriendRequest[]; onChanged(): void }) {
  const { authRequest } = useAuth()
  async function answer(id: string, action: 'accept' | 'decline') {
    await authRequest(`/api/friend-requests/${id}/${action}`, { method: 'POST' })
    onChanged()
  }
  return (
    <ul className="space-y-2">
      {requests.map((r) => (
        <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.05] px-3 py-2.5">
          <Link to={`/u/${r.from.username}`}>
            <Avatar name={r.from.displayName} url={r.from.avatarUrl} size={40} />
          </Link>
          <Link to={`/u/${r.from.username}`} className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{r.from.displayName}</span>
            <span className="block text-xs text-white/55">
              @{r.from.username} · {timeAgo(r.createdAtUtc)}
            </span>
          </Link>
          <button type="button" onClick={() => answer(r.id, 'accept')} className="rounded-full bg-sky-500 px-3 py-1.5 text-xs font-bold hover:bg-sky-400">
            Aceitar
          </button>
          <button type="button" onClick={() => answer(r.id, 'decline')} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/15">
            Recusar
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Botões no perfil de outra pessoa: Seguir e Amizade, nos estados certos. */
export function RelationshipButtons({ username, relationship, onChanged }: { username: string; relationship: Relationship | null; onChanged(): void }) {
  const { state, authRequest } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (state.status !== 'authenticated' || !relationship) {
    return (
      <Link to="/entrar" state={{ from: `/u/${username}` }} className={primary}>
        <UserPlus className="size-4" /> Entrar para seguir
      </Link>
    )
  }

  async function act(path: string, method: 'PUT' | 'POST' | 'DELETE', confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(true)
    setError(null)
    try {
      await authRequest(path, { method })
      onChanged()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não deu certo. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  const follow = relationship.following ? (
    <button type="button" disabled={busy} onClick={() => act(`/api/users/${username}/follow`, 'DELETE')} className={secondary}>
      <Check className="size-4" /> Seguindo
    </button>
  ) : (
    <button type="button" disabled={busy} onClick={() => act(`/api/users/${username}/follow`, 'PUT')} className={primary}>
      <UserPlus className="size-4" /> {relationship.followsMe ? 'Seguir de volta' : 'Seguir'}
    </button>
  )

  const friend = {
    none: (
      <button type="button" disabled={busy} onClick={() => act(`/api/users/${username}/friend-request`, 'POST')} className={secondary}>
        <UserPlus className="size-4" /> Adicionar amigo
      </button>
    ),
    pendingSent: (
      <button type="button" disabled={busy} onClick={() => act(`/api/users/${username}/friend`, 'DELETE', 'Cancelar o pedido de amizade?')} className={secondary}>
        <Clock className="size-4" /> Pedido enviado
      </button>
    ),
    pendingReceived: (
      <button type="button" disabled={busy} onClick={() => act(`/api/friend-requests/${relationship.friendRequestId}/accept`, 'POST')} className={primary}>
        <UserRoundCheck className="size-4" /> Aceitar amizade
      </button>
    ),
    friends: (
      <button type="button" disabled={busy} onClick={() => act(`/api/users/${username}/friend`, 'DELETE', 'Desfazer a amizade?')} className={secondary}>
        <UserRoundCheck className="size-4 text-emerald-300" /> Amigos
      </button>
    ),
  }[relationship.friendship]

  return (
    <>
      {follow}
      {friend}
      {error && <p className="w-full text-xs text-rose-300">{error}</p>}
    </>
  )
}

const primary =
  'flex items-center gap-1.5 rounded-full bg-linear-to-r from-sky-400 to-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 hover:from-sky-300 hover:to-sky-400 disabled:opacity-60'
const secondary = 'flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-60'
