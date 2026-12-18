import { Check, Clock, UserMinus, UserPlus, UserRoundCheck, Waves } from 'lucide-react'
import { useState, type UIEvent } from 'react'
import { Link } from 'react-router'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { Avatar } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { cloudinaryResized, formatScore, timeAgo, type Session } from '../sessions/sessionApi'
import type { FriendRequest, Relationship } from './useProfileData'

/** Lugares tracejados depois das sessões, cada um mais apagado (o "espaço para as próximas"). */
const PLACEHOLDERS = ['border-white/20 bg-abyss/25', 'border-white/12 bg-abyss/15', 'border-white/8 bg-abyss/10']

/**
 * Sessões numa fileira que rola para o lado, sem painel em volta: a primeira aparece normal e as
 * seguintes vão sumindo para a direita (só aparecem rolando). No fim da fileira o sumiço sai.
 * Sem desfoque (backdrop-blur): desfoque grande aqui fazia o navegador desenhar uma sombra errada
 * quando o menu de baixo era redesenhado (ao passar o mouse).
 */
export function SessionStrip({ sessions }: { sessions: Session[] }) {
  const [atEnd, setAtEnd] = useState(false)
  const placeholders = PLACEHOLDERS.slice(0, Math.max(0, 4 - sessions.length))

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8)
  }

  return (
    <div
      onScroll={onScroll}
      className={`no-scrollbar -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1 ${
        atEnd ? '' : '[mask-image:linear-gradient(90deg,#000_0%,#000_32%,rgb(0_0_0/0.18)_80%,transparent_100%)]'
      }`}
    >
      {sessions.map((s) => (
        <Link
          key={s.id}
          to={`/sessoes/${s.id}`}
          className="group relative aspect-[4/5] w-36 shrink-0 snap-start overflow-hidden rounded-3xl border border-white/15 bg-abyss/55 lg:w-44"
        >
          {s.photoUrls[0] ? (
            <img src={cloudinaryResized(s.photoUrls[0], 400)} alt={`Sessão em ${s.spot.name}`} loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
          ) : (
            <span className="grid size-full place-items-center bg-[radial-gradient(120%_80%_at_50%_30%,#0c4a6e,#04121f)]">
              <Waves className="size-8 text-sky-300/50" />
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
      ))}
      {placeholders.map((style) => (
        <div key={style} aria-hidden="true" className={`aspect-[4/5] w-36 shrink-0 rounded-3xl border border-dashed lg:w-44 ${style}`} />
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
