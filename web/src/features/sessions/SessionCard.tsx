import { Heart, MessageCircle, Waves, Wind, Zap } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/ui'
import { useAuth } from '../auth/authContext'
import { WIND_KINDS, formatNumber } from '../forecast/forecastFormat'
import { ScorePlacard } from './ScorePlacard'
import { SessionPhotos } from './SessionPhotos'
import { timeAgo, type Session } from './sessionApi'

interface Props {
  session: Session
  /** Avisa a lista quando a sessão muda (ex.: curtida), para atualizar sem recarregar. */
  onChange(session: Session): void
}

/**
 * Publicação no feed: a foto ocupa o cartão inteiro (sempre no mesmo formato 4:5), com o autor e o
 * placar neon da nota no topo, e as condições, a legenda e as ações embaixo, sobre um degradê.
 */
export function SessionCard({ session, onChange }: Props) {
  const { state, authRequest } = useAuth()
  const navigate = useNavigate()
  const height = session.waveHeightM ?? session.conditions?.waveHeightM ?? null
  const windKind = session.conditions?.windKind ? WIND_KINDS[session.conditions.windKind] : null
  const detail = `/sessoes/${session.id}`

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

  return (
    // Sem fundo nem borda: onde a foto não ocupa o quadrado, aparece o fundo da página.
    <article className="relative mx-auto aspect-[4/5] w-full max-w-[520px] overflow-hidden rounded-[26px]">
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

      {/* Embaixo: condições, legenda e ações */}
      <footer className="absolute inset-x-4 bottom-4">
        <div className="flex flex-wrap gap-1.5">
          {height != null && (
            <Chip>
              <Waves className="size-3.5 text-sky-300" />
              {formatNumber(height)} m{session.conditions?.wavePeriodS != null && ` · ${formatNumber(session.conditions.wavePeriodS, 0)} s`}
            </Chip>
          )}
          {windKind && (
            <Chip>
              <Wind className="size-3.5 text-white/70" />
              <span className={windKind.className}>{windKind.label}</span>
            </Chip>
          )}
          {session.conditions?.energyJm2 != null && (
            <Chip>
              <Zap className="size-3.5 text-violet-300" />
              <span className="text-violet-200">{formatNumber(session.conditions.energyJm2, 0)} J/m²</span>
            </Chip>
          )}
        </div>

        {session.caption && (
          <Link to={detail} className="mt-2 line-clamp-2 block text-sm leading-snug [text-shadow:0_1px_3px_rgb(0_0_0/0.95),0_0_12px_rgb(0_0_0/0.7)]">
            <b>@{session.author.username}</b> <span className="text-white/85">{session.caption}</span>
          </Link>
        )}

        <div className="mt-2.5 flex items-center gap-5 text-sm font-bold [filter:drop-shadow(0_1px_3px_rgb(0_0_0/0.9))]">
          <button type="button" onClick={() => setLike(!session.likedByMe)} aria-pressed={session.likedByMe} className="flex items-center gap-1.5">
            <Heart className={`size-5 transition ${session.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
            {session.likeCount}
          </button>
          <Link to={detail} className="flex items-center gap-1.5">
            <MessageCircle className="size-5" />
            {session.commentCount}
          </Link>
          <Link to={detail} className="ml-auto text-xs font-semibold text-white/70 hover:text-white">
            {session.myScore != null ? `Sua nota: ${formatNumber(session.myScore)}` : session.isMine ? 'Ver sessão' : 'Dar nota'}
          </Link>
        </div>
      </footer>
    </article>
  )
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-abyss/55 px-2.5 py-1 text-xs font-bold backdrop-blur-sm">
      {children}
    </span>
  )
}
