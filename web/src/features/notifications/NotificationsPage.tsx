import { ArrowLeft, BellOff, Heart, MessageCircle, Reply, Sparkles, ThumbsUp, Trophy, UserPlus, Users, Waves, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/ui'
import { useAuth } from '../auth/authContext'
import { formatHour, formatNumber, WIND_KINDS } from '../forecast/forecastFormat'
import { cloudinaryResized } from '../sessions/sessionApi'
import { NOTIFICATIONS_CHANGED, type AppNotification, type NotificationList, type NotificationType } from './notificationsApi'

const BRAZIL_OFFSET_MS = 3 * 60 * 60 * 1000
const localDay = (iso: string | number) => new Date(new Date(iso).getTime() - BRAZIL_OFFSET_MS).toISOString().slice(0, 10)
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })

/** Ícone e cor de cada tipo (o selinho no canto do avatar). */
const KIND: Record<Exclude<NotificationType, 'seaAlert'>, { icon: LucideIcon; color: string }> = {
  sessionLiked: { icon: Heart, color: 'bg-rose-500' },
  sessionCommented: { icon: MessageCircle, color: 'bg-sky-500' },
  commentReplied: { icon: Reply, color: 'bg-indigo-500' },
  commentLiked: { icon: ThumbsUp, color: 'bg-rose-500' },
  sessionScored: { icon: Trophy, color: 'bg-amber-500' },
  newFollower: { icon: UserPlus, color: 'bg-emerald-500' },
  friendRequest: { icon: Users, color: 'bg-emerald-500' },
  friendAccepted: { icon: Users, color: 'bg-emerald-500' },
}

/**
 * /notificacoes — no estilo do resumo: sem caixas, direto sobre a foto. O alerta do mar de amanhã fica em destaque
 * no topo; o resto vem por dia (Hoje, Ontem, Antes). Abrir a página marca tudo como lido; o que era novo continua
 * com o pontinho azul até sair da página.
 */
export function NotificationsPage() {
  const { authRequest } = useAuth()
  const navigate = useNavigate()
  // "now" = quando a lista chegou (base de Hoje/Ontem e do alerta "ainda por vir").
  const [loaded, setLoaded] = useState<{ list: NotificationList; now: number } | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    authRequest<NotificationList>('/api/me/notifications')
      .then(async (data) => {
        if (!alive) return
        setLoaded({ list: data, now: Date.now() })
        if (data.unreadCount > 0) {
          await authRequest('/api/me/notifications/read-all', { method: 'POST' })
          window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)) // o botão zera o número
        }
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [authRequest])

  const list = loaded?.list
  const now = loaded?.now ?? 0
  // Alerta do mar ainda por vir: em destaque no topo (e fora da lista).
  const highlight = list?.items.find((n) => n.type === 'seaAlert' && n.seaAlert && Date.parse(n.seaAlert.timeUtc) > now) ?? null
  const rest = list?.items.filter((n) => n !== highlight) ?? []
  const today = localDay(now)
  const yesterday = localDay(now - 24 * 60 * 60 * 1000)
  const groups: [string, AppNotification[]][] = [
    ['Hoje', rest.filter((n) => localDay(n.createdAtUtc) === today)],
    ['Ontem', rest.filter((n) => localDay(n.createdAtUtc) === yesterday)],
    ['Antes', rest.filter((n) => localDay(n.createdAtUtc) < yesterday)],
  ]

  return (
    <div className="page-in relative min-h-full">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(180deg,rgb(4_18_31/0.4),rgb(4_18_31/0.85))]" />
      <main className="mx-auto max-w-2xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 [text-shadow:0_1px_4px_rgb(0_0_0/0.8)] lg:pt-10">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-white">
          <ArrowLeft className="size-4" /> Voltar
        </button>

        <p className="mt-6 text-xs font-extrabold tracking-[0.14em] text-swell uppercase">Notificações</p>
        {!list ? (
          error ? <p className="py-16 text-center text-sm text-white/70">Não foi possível carregar os avisos.</p> : <div className="h-80" aria-busy="true" />
        ) : (
          <>
            <h1 className="mt-1 font-display text-4xl leading-tight font-semibold">
              {list.unreadCount === 0 ? 'Tudo em dia' : `${list.unreadCount} ${list.unreadCount === 1 ? 'nova' : 'novas'}`}
            </h1>

            {highlight?.seaAlert && <SeaAlertCard n={highlight} />}

            {rest.length === 0 && !highlight ? (
              <div className="flex flex-col items-center py-16 text-center">
                <BellOff className="size-9 text-swell/80" />
                <p className="mt-3 text-sm text-white/80">Nenhum aviso ainda. Curtidas, comentários, notas e o alerta do mar aparecem aqui.</p>
              </div>
            ) : (
              groups.map(([title, items]) =>
                items.length ? (
                  <section key={title} className="mt-6">
                    <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/55 uppercase">{title}</p>
                    <ul className="mt-1">
                      {items.map((n) => (
                        <NotificationRow key={n.id} n={n} />
                      ))}
                    </ul>
                  </section>
                ) : null,
              )
            )}
          </>
        )}
      </main>
    </div>
  )
}

function SeaAlertCard({ n }: { n: AppNotification }) {
  const alert = n.seaAlert!
  const wind = alert.windKind ? WIND_KINDS[alert.windKind] : null
  return (
    <Link
      to={`/?spot=${encodeURIComponent(alert.spotSlug)}&hora=${encodeURIComponent(alert.timeUtc)}`}
      className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-300/40 bg-linear-to-br from-emerald-500/25 to-sky-500/20 p-3.5 [text-shadow:none] hover:border-emerald-300/70"
    >
      <Waves className="size-7 shrink-0 text-emerald-300" />
      <span className="text-sm leading-snug">
        <b className="text-emerald-300">{whenLabel(alert.timeUtc)}</b> {alert.spotName} deve ter <b>{formatNumber(alert.waveHeightM)} m</b>
        {wind && (
          <>
            {' '}e vento <b className={wind.className}>{wind.label}</b>
          </>
        )}
        , parecido com os seus dias preferidos.
        <span className="mt-0.5 block text-[11px] text-white/55">Alerta do mar · {timeAgo(n.createdAtUtc)}</span>
      </span>
      {!n.isRead && <UnreadDot />}
    </Link>
  )
}

function NotificationRow({ n }: { n: AppNotification }) {
  if (n.type === 'seaAlert') {
    const alert = n.seaAlert
    return (
      <Row to={alert ? `/?spot=${encodeURIComponent(alert.spotSlug)}&hora=${encodeURIComponent(alert.timeUtc)}` : '/'} unread={!n.isRead} when={n.createdAtUtc}
        avatar={<span className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-500/25 text-emerald-300"><Sparkles className="size-5" /></span>}
      >
        {alert ? <>Alerta do mar: {alert.spotName} com <b>{formatNumber(alert.waveHeightM)} m</b> ({whenLabel(alert.timeUtc).toLowerCase()})</> : 'Alerta do mar'}
      </Row>
    )
  }

  const actor = n.actor
  const name = <b>{actor?.displayName ?? 'Alguém'}</b>
  const kind = KIND[n.type]
  const spot = n.sessionSpotName ? ` em ${n.sessionSpotName}` : ''
  const quote = n.commentText ? <span className="text-white/75">: “{n.commentText}”</span> : null
  const text: Record<typeof n.type, ReactNode> = {
    sessionLiked: <>{name}{n.othersCount > 0 && <> e mais {n.othersCount}</>} {n.othersCount > 0 ? 'curtiram' : 'curtiu'} sua sessão{spot}</>,
    sessionCommented: <>{name} comentou na sua sessão{quote}</>,
    commentReplied: <>{name} respondeu seu comentário{quote}</>,
    commentLiked: <>{name} curtiu seu comentário{quote}</>,
    sessionScored: <>{name} te deu <b className="font-display text-amber-300">{formatNumber(n.score)}</b> na sessão{spot}</>,
    newFollower: <>{name} começou a te seguir</>,
    friendRequest: <>{name} quer ser seu amigo</>,
    friendAccepted: <>{name} aceitou seu pedido de amizade</>,
  }
  const to = n.sessionId ? `/sessoes/${n.sessionId}` : n.type === 'friendRequest' ? '/perfil' : actor ? `/u/${actor.username}` : '/'

  return (
    <Row
      to={to}
      unread={!n.isRead}
      when={n.createdAtUtc}
      avatar={
        <span className="relative shrink-0 [text-shadow:none]">
          <Avatar name={actor?.displayName ?? '?'} url={actor?.avatarUrl ?? null} size={40} />
          <span className={`absolute -right-1 -bottom-1 grid size-[19px] place-items-center rounded-full border-2 border-abyss text-white ${kind.color}`}>
            <kind.icon className="size-2.5" strokeWidth={3} />
          </span>
        </span>
      }
      thumb={n.sessionPhotoUrl}
    >
      {text[n.type]}
    </Row>
  )
}

function Row({ to, unread, when, avatar, thumb, children }: { to: string; unread: boolean; when: string; avatar: ReactNode; thumb?: string | null; children: ReactNode }) {
  return (
    <li className="border-b border-white/10 last:border-0">
      <Link to={to} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-white/5">
        {avatar}
        <span className="min-w-0 flex-1 text-[14px] leading-snug">
          <span className="line-clamp-2">{children}</span>
          <span className="mt-0.5 block text-[11.5px] text-white/50">{timeAgo(when)}</span>
        </span>
        {thumb && <img src={cloudinaryResized(thumb, 120)} alt="" className="size-11 shrink-0 rounded-lg object-cover" loading="lazy" />}
        {unread && <UnreadDot />}
      </Link>
    </li>
  )
}

function UnreadDot() {
  return <span aria-label="nova" className="size-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
}

/** "Amanhã às 07:00", "Hoje às 16:00" ou "Sábado às 09:00". */
function whenLabel(iso: string) {
  const day = localDay(iso)
  const now = Date.now()
  const prefix =
    day === localDay(now) ? 'Hoje' : day === localDay(now + 24 * 60 * 60 * 1000) ? 'Amanhã' : capitalize(weekday.format(new Date(iso)))
  return `${prefix} às ${formatHour(iso)}`
}

/** "agora", "12 min", "3 h", "ontem", "5 d". */
function timeAgo(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.round(hours / 24)
  return days === 1 ? 'ontem' : `${days} d`
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
