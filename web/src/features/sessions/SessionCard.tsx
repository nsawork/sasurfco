import { Heart, MessageCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/ui'
import { useAuth } from '../auth/authContext'
import { formatNumber } from '../forecast/forecastFormat'
import { CaptionTicker } from './CaptionTicker'
import { FeedCommentBox } from './FeedCommentBox'
import { LockedOverlay } from './LockedOverlay'
import { ScorePlacard } from './ScorePlacard'
import { SessionPhotos } from './SessionPhotos'
import { SessionSeaSummary } from './SessionSeaSummary'
import { timeAgo, type Session } from './sessionApi'

interface Props {
  session: Session
  /** Avisa a lista quando a sessão muda (ex.: curtida), para atualizar sem recarregar. */
  onChange(session: Session): void
  /** Ir passando os comentários embaixo da foto (feed). No detalhe os comentários já estão logo abaixo. */
  rotateComments?: boolean
  /** Resumo do mar embaixo das fotos (feed). Na página da sessão o cartão completo já aparece mais abaixo. */
  showSea?: boolean
  /** Na página da sessão: a legenda cortada abre com "ver mais" (em vez do "Ver sessão", que levaria para a mesma página). */
  inDetail?: boolean
}

/**
 * Publicação no feed: as fotos num quadro sempre no mesmo formato 4:5, com o autor e o placar neon da
 * nota no topo. Embaixo das fotos: o mar naquela hora (resumo), a legenda/comentários e as ações.
 */
export function SessionCard({ session, onChange, rotateComments = true, showSea = true, inDetail = false }: Props) {
  const { state, authRequest } = useAuth()
  const navigate = useNavigate()
  const detail = `/sessoes/${session.id}`

  const [captionOverflows, setCaptionOverflows] = useState(false)
  const [captionOpen, setCaptionOpen] = useState(false)

  const [heart, setHeart] = useState(0) // muda a cada dois toques: reinicia a animação do coração
  const lastTap = useRef(0)

  async function setLike(liked: boolean) {
    if (state.status !== 'authenticated') {
      navigate('/entrar', { state: { from: '/feed' } })
      return
    }
    if (liked === session.likedByMe) return
    // Muda na tela na hora e confirma com a API; se falhar, volta como estava.
    onChange({ ...session, likedByMe: liked, likeCount: session.likeCount + (liked ? 1 : -1) })
    try {
      await authRequest(`/api/sessions/${session.id}/like`, { method: liked ? 'PUT' : 'DELETE' })
    } catch {
      onChange(session)
    }
  }

  /** Dois toques rápidos na foto = curtir (como no Instagram; dois toques de novo não descurtem). */
  function onPhotoTap() {
    const now = Date.now()
    if (now - lastTap.current < 300) {
      lastTap.current = 0
      setHeart((n) => n + 1)
      setLike(true)
    } else {
      lastTap.current = now
    }
  }

  const card = (
    <article className="mx-auto w-full max-w-[520px]">
      {/* Sem fundo nem borda: onde a foto não ocupa o quadrado, aparece o fundo da página. */}
      <div className="relative aspect-[4/5] overflow-hidden rounded-[26px]">
        <div className="size-full touch-manipulation" onPointerUp={onPhotoTap}>
          <SessionPhotos urls={session.photoUrls} alt={`Sessão de ${session.author.displayName} em ${session.spot.name}`} />
        </div>
        {heart > 0 && (
          <Heart
            key={heart}
            aria-hidden="true"
            className="heart-pop pointer-events-none absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2 fill-rose-500 text-rose-500 drop-shadow-[0_4px_18px_rgb(0_0_0/0.5)]"
          />
        )}

        {/* Topo: autor + placar */}
        <header className="absolute inset-x-3 top-3 flex items-start gap-2.5">
          <Link to={`/u/${session.author.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="rounded-full ring-2 ring-sky-300/80">
              <Avatar name={session.author.displayName} url={session.author.avatarUrl} size={36} />
            </span>
            <span className="min-w-0 leading-tight [text-shadow:0_1px_3px_rgb(0_0_0/0.95),0_0_12px_rgb(0_0_0/0.7)]">
              <span className="block truncate text-sm font-extrabold">
                {session.author.displayName} <span className="font-semibold text-white/70">@{session.author.username}</span>
              </span>
              <span className="block truncate text-xs text-white/75">
                {session.spot.name} · {timeAgo(session.createdAtUtc)}
              </span>
            </span>
          </Link>
          <Link to={detail} aria-label="Ver a nota e dar a sua">
            <ScorePlacard average={session.scoreAverage} count={session.scoreCount} />
          </Link>
        </header>
      </div>

      {showSea && <SessionSeaSummary session={session} />}

      {/* Legenda/comentários e ações, embaixo de tudo */}
      <footer className="px-1 pt-1">
        <CaptionTicker
          session={session}
          to={detail}
          rotate={rotateComments}
          expanded={captionOpen}
          onOverflow={inDetail ? setCaptionOverflows : undefined}
        />

        <div className="mt-2.5 flex items-center gap-5 text-sm font-bold [filter:drop-shadow(0_1px_3px_rgb(0_0_0/0.9))]">
          <button type="button" onClick={() => setLike(!session.likedByMe)} aria-pressed={session.likedByMe} className="flex items-center gap-1.5">
            <Heart className={`size-5 transition ${session.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
            {session.likeCount}
          </button>
          <Link to={detail} className="flex items-center gap-1.5">
            <MessageCircle className="size-5" />
            {session.commentCount}
          </Link>
          {inDetail ? (
            // Já está na sessão: no lugar de "Ver sessão", abre/fecha a legenda cortada.
            (captionOverflows || captionOpen) && (
              <button type="button" onClick={() => setCaptionOpen((open) => !open)} className="ml-auto text-xs font-semibold text-white/70 hover:text-white">
                {captionOpen ? 'ver menos' : 'ver mais'}
              </button>
            )
          ) : (
            <Link to={detail} className="ml-auto text-xs font-semibold text-white/70 hover:text-white">
              {session.myScore != null ? `Sua nota: ${formatNumber(session.myScore)}` : session.isMine ? 'Ver sessão' : 'Dar nota'}
            </Link>
          )}
        </div>

        {/* No feed: comentar sem abrir a sessão (na página da sessão os comentários já ficam logo abaixo). */}
        {!inDetail && <FeedCommentBox session={session} onChange={onChange} />}
      </footer>
    </article>
  )

  // Sem conta: a postagem inteira embaçada, com o cadeado por cima.
  return session.isLocked ? <div className="mx-auto w-full max-w-[520px]"><LockedOverlay>{card}</LockedOverlay></div> : card
}
