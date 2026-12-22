import { Check, ChevronRight, Clock, Star, UserMinus, UserPlus, UserRoundCheck, Waves } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { Avatar } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { LockedOverlay } from '../sessions/LockedOverlay'
import { cloudinaryResized, formatScore, timeAgo, type Session } from '../sessions/sessionApi'
import { FocusStrip } from './FocusStrip'
import type { Spot } from '../spots/useSpots'
import type { FriendRequest, Relationship } from './useProfileData'

/** Sessões numa fileira com um lugar em foco (foto de capa, pico, nota). */
export function SessionStrip({ sessions }: { sessions: Session[] }) {
  const frame = 'group relative block size-full overflow-hidden rounded-3xl border border-white/15'
  return (
    <FocusStrip items={sessions} getKey={(s) => s.id}>
      {(s) =>
        s.isLocked ? (
          // Sem conta: miniatura borrada com cadeado (tocar leva ao login).
          <div className="size-full overflow-hidden rounded-3xl border border-white/15">
            <LockedOverlay compact>
              <div className={frame}>
                <SessionTileContent session={s} />
              </div>
            </LockedOverlay>
          </div>
        ) : (
          <Link to={`/sessoes/${s.id}`} className={frame}>
            <SessionTileContent session={s} />
          </Link>
        )
      }
    </FocusStrip>
  )
}

function SessionTileContent({ session: s }: { session: Session }) {
  return (
    <>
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
    </>
  )
}

/** Praias visitadas (das sessões carregadas), com quantas vezes. */
/**
 * Aba Praias: as praias favoritas (★), numa lista sem caixas, só com linhas finas entre elas e o fundo
 * da página aparecendo. Mostra quantas sessões a pessoa tem em cada uma; tocar abre a praia em Ondas.
 */
export function FavoriteSpots({ spots, sessions }: { spots: Spot[]; sessions: Session[] }) {
  const count = (slug: string) => sessions.filter((s) => s.spot.slug === slug).length
  const [atEnd, setAtEnd] = useState(false)
  const more = spots.length > 2

  return (
    // Altura de 2 praias (cada linha tem 60 px); as próximas aparecem rolando para baixo.
    // Com mais de 2, a parte de baixo vai sumindo até chegar ao fim (sinal de que tem mais).
    <ul
      onScroll={(e) => {
        const el = e.currentTarget
        setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 4)
      }}
      className={`no-scrollbar max-h-[120px] divide-y divide-white/14 overflow-y-auto overscroll-contain [text-shadow:0_1px_3px_rgb(0_0_0/0.8)] ${
        more && !atEnd ? '[mask-image:linear-gradient(180deg,#000_75%,transparent)]' : ''
      }`}
    >
      {spots.map((spot) => {
        const n = count(spot.slug)
        return (
          <li key={spot.slug}>
            <Link to={`/ondas?spot=${spot.slug}`} className="group flex h-[60px] items-center gap-3 px-1">
              <Star className="size-[18px] shrink-0 fill-amber-300 text-amber-300" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold group-hover:text-sky-200">{spot.name}</span>
                <span className="block truncate text-xs text-white/62">{spot.region}</span>
              </span>
              <span className="text-[13px] font-bold whitespace-nowrap text-sky-200">
                {n} {n === 1 ? 'sessão' : 'sessões'}
              </span>
              <ChevronRight className="size-4 shrink-0 text-white/55" />
            </Link>
          </li>
        )
      })}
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
    <FocusStrip items={requests} getKey={(r) => r.id}>
      {(r) => (
        <div className="flex size-full flex-col items-center justify-center rounded-3xl border border-white/15 bg-white/[0.04] px-2.5 text-center">
          {/* Tudo cabe no cartão 4:5 (mesmo tamanho dos das sessões) */}
          <Link to={`/u/${r.from.username}`} title={`Pedido ${timeAgo(r.createdAtUtc)}`} className="flex min-w-0 flex-col items-center">
            <Avatar name={r.from.displayName} url={r.from.avatarUrl} size={40} />
            <span className="mt-1.5 block max-w-full truncate text-[13px] leading-tight font-bold">{r.from.displayName}</span>
            <span className="block max-w-full truncate text-[10.5px] text-white/55">@{r.from.username}</span>
          </Link>
          <button type="button" onClick={() => answer(r.id, 'accept')} className="mt-2 h-7 w-full rounded-full bg-sky-500 text-xs font-bold hover:bg-sky-400">
            Aceitar
          </button>
          <button type="button" onClick={() => answer(r.id, 'decline')} className="mt-1.5 h-7 w-full rounded-full border border-white/15 text-xs font-bold text-white/75 hover:bg-white/10">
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
