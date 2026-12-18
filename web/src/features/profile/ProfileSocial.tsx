import { Check, Clock, MapPin, UserMinus, UserPlus, UserRoundCheck, Waves } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { Avatar } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { cloudinaryResized, formatScore, timeAgo, type Session } from '../sessions/sessionApi'
import { FocusStrip } from './FocusStrip'
import type { FriendRequest, Relationship } from './useProfileData'

/** Sessões numa fileira com um lugar em foco (foto de capa, pico, nota). */
export function SessionStrip({ sessions }: { sessions: Session[] }) {
  return (
    <FocusStrip items={sessions} getKey={(s) => s.id}>
      {(s) => (
        <Link to={`/sessoes/${s.id}`} className="group relative block size-full overflow-hidden rounded-3xl border border-white/15">
          {s.photoUrls[0] ? (
            <img src={cloudinaryResized(s.photoUrls[0], 400)} alt={`Sessão em ${s.spot.name}`} loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
          ) : (
            <span className="grid size-full place-items-center bg-white/[0.04]">
              <Waves className="size-8 text-sky-300/60" />
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-abyss/90 to-transparent px-3 pt-8 pb-2.5 text-left">
            <span className="block truncate text-sm font-bold">{s.spot.name}</span>
            <span className="block text-[11px] text-white/60">{timeAgo(s.createdAtUtc)}</span>
          </span>
          {s.scoreAverage != null && (
            <span className="absolute top-2 right-2 rounded-lg border border-sky-400 bg-abyss/85 px-1.5 py-0.5 font-display text-xs font-bold text-sky-50 tabular-nums">
              {formatScore(s.scoreAverage)}
            </span>
          )}
          {s.visibility === 'private' && (
            <span className="absolute top-2 left-2 rounded-md bg-abyss/85 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">só eu</span>
          )}
        </Link>
      )}
    </FocusStrip>
  )
}

/** Praias visitadas (das sessões carregadas), com quantas vezes. */
export function SpotsVisited({ sessions }: { sessions: Session[] }) {
  // Uma praia por cartão: quantas sessões, a última vez e a foto mais recente de lá (as sessões vêm da mais nova).
  const spots = new Map<string, { slug: string; name: string; region: string; count: number; last: string; photo: string | null }>()
  for (const s of sessions) {
    const spot = spots.get(s.spot.slug) ?? { ...s.spot, count: 0, last: s.createdAtUtc, photo: s.photoUrls[0] ?? null }
    spot.count++
    spot.photo ??= s.photoUrls[0] ?? null
    spots.set(s.spot.slug, spot)
  }
  const list = [...spots.values()].sort((a, b) => b.count - a.count)

  return (
    <FocusStrip items={list} getKey={(spot) => spot.slug}>
      {(spot) => (
        <Link to={`/ondas?spot=${spot.slug}`} className="group relative block size-full overflow-hidden rounded-3xl border border-white/15">
          {spot.photo ? (
            <img src={cloudinaryResized(spot.photo, 400)} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
          ) : (
            <span className="grid size-full place-items-center bg-white/[0.04]">
              <MapPin className="size-8 text-sky-300/60" />
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-abyss/90 to-transparent px-3 pt-10 pb-2.5 text-left">
            <span className="block truncate text-sm font-bold">{spot.name}</span>
            <span className="block truncate text-[11px] text-white/60">{spot.region}</span>
            <span className="mt-0.5 block text-[11px] font-semibold text-sky-200">
              {spot.count} {spot.count === 1 ? 'sessão' : 'sessões'} · {timeAgo(spot.last)}
            </span>
          </span>
        </Link>
      )}
    </FocusStrip>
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
    <FocusStrip items={requests} getKey={(r) => r.id}>
      {(r) => (
        <div className="flex size-full flex-col items-center justify-center rounded-3xl border border-white/15 bg-white/[0.04] px-2.5 text-center">
          <Link to={`/u/${r.from.username}`} className="flex min-w-0 flex-col items-center">
            <Avatar name={r.from.displayName} url={r.from.avatarUrl} size={52} />
            <span className="mt-2 block max-w-full truncate text-sm font-bold">{r.from.displayName}</span>
            <span className="block max-w-full truncate text-[11px] text-white/55">@{r.from.username}</span>
            <span className="block text-[10px] text-white/40">{timeAgo(r.createdAtUtc)}</span>
          </Link>
          <button type="button" onClick={() => answer(r.id, 'accept')} className="mt-2.5 w-full rounded-full bg-sky-500 py-1.5 text-xs font-bold hover:bg-sky-400">
            Aceitar
          </button>
          <button type="button" onClick={() => answer(r.id, 'decline')} className="mt-1.5 w-full rounded-full border border-white/15 py-1.5 text-xs font-bold text-white/75 hover:bg-white/10">
            Recusar
          </button>
        </div>
      )}
    </FocusStrip>
  )
}

/** Botões no perfil de outra pessoa: Seguir e Amizade, nos estados certos. */
export function RelationshipButtons({ username, relationship, onChanged }: { username: string; relationship: Relationship | null; onChanged(): void }) {
  const { state, authRequest } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<{ path: string; title: string; text: string; label: string } | null>(null)

  if (state.status !== 'authenticated' || !relationship) {
    return (
      <Link to="/entrar" state={{ from: `/u/${username}` }} className={primary}>
        <UserPlus className="size-4" /> Entrar para seguir
      </Link>
    )
  }

  async function act(path: string, method: 'PUT' | 'POST' | 'DELETE') {
    setBusy(true)
    setError(null)
    try {
      await authRequest(path, { method })
      onChanged()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não deu certo. Tente de novo.')
    } finally {
      setBusy(false)
      setPending(null)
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
      <button type="button" disabled={busy} onClick={() => setPending({ path: `/api/users/${username}/friend`, title: 'Cancelar o pedido de amizade?', text: `@${username} não vai mais ver o seu pedido.`, label: 'Cancelar pedido' })} className={secondary}>
        <Clock className="size-4" /> Pedido enviado
      </button>
    ),
    pendingReceived: (
      <button type="button" disabled={busy} onClick={() => act(`/api/friend-requests/${relationship.friendRequestId}/accept`, 'POST')} className={primary}>
        <UserRoundCheck className="size-4" /> Aceitar amizade
      </button>
    ),
    friends: (
      <button type="button" disabled={busy} onClick={() => setPending({ path: `/api/users/${username}/friend`, title: 'Desfazer a amizade?', text: `Você e @${username} deixam de ser amigos.`, label: 'Desfazer amizade' })} className={secondary}>
        <UserRoundCheck className="size-4 text-emerald-300" /> Amigos
      </button>
    ),
  }[relationship.friendship]

  return (
    <>
      {follow}
      {friend}
      {error && <p className="w-full text-xs text-rose-300">{error}</p>}
      {pending && (
        <ConfirmSheet
          title={pending.title}
          text={pending.text}
          confirmLabel={pending.label}
          icon={UserMinus}
          busy={busy}
          onConfirm={() => act(pending.path, 'DELETE')}
          onCancel={() => setPending(null)}
        />
      )}
    </>
  )
}

const primary =
  'flex items-center gap-1.5 rounded-full bg-linear-to-r from-sky-400 to-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 hover:from-sky-300 hover:to-sky-400 disabled:opacity-60'
const secondary = 'flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-60'
