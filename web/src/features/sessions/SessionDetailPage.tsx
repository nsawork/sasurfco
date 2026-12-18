import { ChevronLeft, Flag, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Avatar, Button, FormAlert } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { WIND_KINDS, cardinal, formatNumber } from '../forecast/forecastFormat'
import { SessionCard } from './SessionCard'
import { formatScore, timeAgo, type Session, type SessionAuthor } from './sessionApi'

interface Comment {
  id: string
  author: SessionAuthor
  text: string
  createdAtUtc: string
  updatedAtUtc: string | null
  authorScore: number | null
  isMine: boolean
  canDelete: boolean
}

interface ScoreSummary {
  average: number | null
  count: number
  myScore: number | null
}

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; session: Session; comments: Comment[] }

/** /sessoes/:id — a sessão completa: foto, nota dos juízes (régua), condições do mar e comentários. */
export function SessionDetailPage() {
  const { id = '' } = useParams()
  const { state: auth, authRequest } = useAuth()
  const navigate = useNavigate()
  const [load, setLoad] = useState<Load>({ status: 'loading' })

  useEffect(() => {
    if (auth.status === 'loading') return // espera saber quem está vendo (curtida e nota "minhas")
    Promise.all([authRequest<Session>(`/api/sessions/${id}`), authRequest<Comment[]>(`/api/sessions/${id}/comments`)]).then(
      ([session, comments]) => setLoad({ status: 'ready', session, comments }),
      (e: unknown) => setLoad({ status: 'error', message: e instanceof ApiError ? e.message : 'Não foi possível abrir a sessão.' }),
    )
  }, [id, auth.status, authRequest])

  if (load.status !== 'ready') {
    return (
      <Shell>
        {load.status === 'error' ? <Box>{load.message}</Box> : <div className="h-40" aria-busy="true" />}
      </Shell>
    )
  }

  const { session, comments } = load
  const setSession = (next: Session) => setLoad({ ...load, session: next })
  const setComments = (next: Comment[]) => setLoad({ ...load, comments: next, session: { ...session, commentCount: next.length } })
  const loggedIn = auth.status === 'authenticated'

  async function remove() {
    if (!window.confirm('Apagar esta sessão? As fotos e os comentários somem junto.')) return
    await authRequest(`/api/sessions/${session.id}`, { method: 'DELETE' })
    navigate('/feed', { replace: true })
  }

  return (
    <Shell>
      <SessionCard session={session} onChange={setSession} />

      {/* Comentários logo abaixo das fotos */}
      <Box>
        <h2 className="text-xs font-extrabold tracking-[0.14em] text-white/55 uppercase">Comentários · {comments.length}</h2>
        <ul className="mt-2 divide-y divide-white/8">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-2.5 py-3">
              <Link to={`/u/${c.author.username}`}>
                <Avatar name={c.author.displayName} url={c.author.avatarUrl} size={32} />
              </Link>
              <div className="min-w-0 flex-1 text-sm">
                <Link to={`/u/${c.author.username}`} className="font-bold hover:underline">
                  @{c.author.username}
                </Link>{' '}
                <span className="break-words text-white/85">{c.text}</span>
                <p className="mt-0.5 text-[11px] text-white/45">
                  {timeAgo(c.createdAtUtc)}
                  {c.updatedAtUtc && ' · editado'}
                  {c.canDelete && (
                    <button
                      type="button"
                      onClick={async () => {
                        await authRequest(`/api/comments/${c.id}`, { method: 'DELETE' })
                        setComments(comments.filter((x) => x.id !== c.id))
                      }}
                      className="ml-2 font-semibold text-white/55 hover:text-rose-300"
                    >
                      apagar
                    </button>
                  )}
                </p>
              </div>
              {c.authorScore != null && (
                <span className="h-fit rounded-lg border border-sky-400 px-1.5 py-0.5 font-display text-xs font-bold text-sky-100 tabular-nums">
                  {formatNumber(c.authorScore)}
                </span>
              )}
            </li>
          ))}
          {comments.length === 0 && <li className="py-3 text-sm text-white/50">Ninguém comentou ainda.</li>}
        </ul>
        {loggedIn && <CommentForm sessionId={session.id} onAdded={(c) => setComments([...comments, c])} />}
      </Box>

      {session.isMine ? (
        <Box>
          <p className="text-sm text-white/70">
            Esta é a sua sessão — quem vê dá a nota.{' '}
            {session.visibility === 'private' && <span className="text-amber-200/80">Só você vê esta sessão.</span>}
          </p>
          <button type="button" onClick={remove} className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-rose-300 hover:text-rose-200">
            <Trash2 className="size-4" /> Apagar sessão
          </button>
        </Box>
      ) : loggedIn ? (
        <JudgePanel session={session} onScored={(s) => setSession({ ...session, scoreAverage: s.average, scoreCount: s.count, myScore: s.myScore })} />
      ) : (
        <Box>
          <Link to="/entrar" state={{ from: `/sessoes/${session.id}` }} className="font-bold text-swell hover:underline">
            Entre
          </Link>{' '}
          <span className="text-white/70">para dar a sua nota de juiz e comentar.</span>
        </Box>
      )}

      <Conditions session={session} />

      {loggedIn && !session.isMine && <ReportLink sessionId={session.id} />}
    </Shell>
  )
}

/** Painel do juiz (opção A1): régua de 0 a 10, de 0,1 em 0,1, com o número grande mudando ao vivo. */
function JudgePanel({ session, onScored }: { session: Session; onScored(summary: ScoreSummary): void }) {
  const { authRequest } = useAuth()
  const [value, setValue] = useState(session.myScore ?? 7)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = value !== session.myScore

  async function send(method: 'PUT' | 'DELETE') {
    setSaving(true)
    setError(null)
    try {
      const summary = await authRequest<ScoreSummary>(`/api/sessions/${session.id}/score`, method === 'PUT' ? { method, body: { score: value } } : { method })
      onScored(summary)
      if (method === 'DELETE') setValue(7)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível salvar a nota.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box>
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-xs font-extrabold tracking-[0.14em] text-white/55 uppercase">Sua nota de juiz</h2>
          <p className="mt-0.5 text-xs text-white/45">
            {session.myScore != null ? `Você deu ${formatNumber(session.myScore)}` : 'De 0 a 10, como num campeonato'}
          </p>
        </div>
        <span className="font-display text-5xl leading-none font-bold text-sky-50 tabular-nums [text-shadow:0_0_14px_#38bdf8]">
          {formatNumber(value)}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={10}
        step={0.1}
        value={value}
        onChange={(e) => setValue(Math.round(Number(e.target.value) * 10) / 10)}
        aria-label="Nota de 0 a 10"
        className="score-range mt-4 w-full"
      />
      <div className="mt-1 flex justify-between text-[11px] text-white/45">
        <span>0</span>
        <span>5</span>
        <span>10</span>
      </div>
      {error && <div className="mt-3"><FormAlert>{error}</FormAlert></div>}
      <div className="mt-3 flex items-center gap-3">
        <Button type="button" loading={saving} disabled={!changed} onClick={() => send('PUT')} className="flex-1">
          {session.myScore != null ? 'Atualizar nota' : 'Enviar nota'}
        </Button>
        {session.myScore != null && (
          <button type="button" onClick={() => send('DELETE')} className="text-sm font-semibold text-white/55 hover:text-white">
            Tirar nota
          </button>
        )}
      </div>
      {session.scoreAverage != null && (
        <p className="mt-3 text-center text-xs text-white/50">
          Média dos juízes: <b className="text-sky-100">{formatScore(session.scoreAverage)}</b> · {session.scoreCount}{' '}
          {session.scoreCount === 1 ? 'juiz' : 'juízes'}
        </p>
      )}
    </Box>
  )
}

/** As condições do mar naquela hora (copiadas da previsão quando a sessão foi publicada). */
function Conditions({ session }: { session: Session }) {
  const c = session.conditions
  const started = new Date(session.startedAtUtc)
  const rows: [string, string, string?][] = [
    ['Quando', `${started.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })}, ${started.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`],
  ]
  if (session.durationMinutes) rows.push(['Duração', `${Math.floor(session.durationMinutes / 60)} h ${String(session.durationMinutes % 60).padStart(2, '0')}`])
  if (session.waveHeightM != null) rows.push(['Ondas (sentiu)', `${formatNumber(session.waveHeightM)} m`])
  if (c) {
    if (c.waveHeightM != null) rows.push(['Ondas (previsão)', `${formatNumber(c.waveHeightM)} m · ${formatNumber(c.wavePeriodS, 0)} s · ${cardinal(c.waveDirectionDeg)}`])
    if (c.swellHeightM != null) rows.push(['Swell', `${formatNumber(c.swellHeightM)} m · ${formatNumber(c.swellPeriodS, 0)} s · ${cardinal(c.swellDirectionDeg)}`, 'text-cyan-300'])
    if (c.windSpeedKmh != null)
      rows.push([
        'Vento',
        `${formatNumber(c.windSpeedKmh, 0)} km/h · ${cardinal(c.windDirectionDeg)}${c.windKind ? ` · ${WIND_KINDS[c.windKind].label}` : ''}`,
        'text-slate-300',
      ])
    if (c.energyJm2 != null) rows.push(['Energia', `${formatNumber(c.energyJm2, 0)} J/m²`, 'text-violet-300'])
    if (c.seaLevelM != null) rows.push(['Maré', `${c.seaLevelM > 0 ? '+' : ''}${formatNumber(c.seaLevelM)} m`, 'text-emerald-300'])
  }

  return (
    <Box>
      <h2 className="text-xs font-extrabold tracking-[0.14em] text-white/55 uppercase">O mar naquela hora · {session.spot.name}</h2>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
        {rows.map(([label, value, color]) => (
          <div key={label}>
            <dt className={`text-[11px] font-bold tracking-wide uppercase ${color ?? 'text-white/50'}`}>{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!c && <p className="mt-2 text-xs text-white/45">Não havia previsão guardada para esse horário.</p>}
    </Box>
  )
}

function CommentForm({ sessionId, onAdded }: { sessionId: string; onAdded(comment: Comment): void }) {
  const { authRequest } = useAuth()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    setSending(true)
    setError(null)
    try {
      onAdded(await authRequest<Comment>(`/api/sessions/${sessionId}/comments`, { method: 'POST', body: { text } }))
      setText('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível comentar.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex items-end gap-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={1}
        maxLength={1000}
        placeholder="Comente a sessão…"
        aria-label="Comentário"
        className="min-h-11 flex-1 resize-none rounded-2xl border border-white/15 bg-abyss/60 px-4 py-2.5 text-base text-white outline-none placeholder:text-white/35 focus:border-swell sm:text-sm"
      />
      <Button type="submit" loading={sending} disabled={!text.trim()} className="shrink-0">
        Enviar
      </Button>
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </form>
  )
}

function ReportLink({ sessionId }: { sessionId: string }) {
  const { authRequest } = useAuth()
  const [state, setState] = useState<'idle' | 'open' | 'sent'>('idle')
  const [reason, setReason] = useState('')

  if (state === 'sent') return <p className="text-center text-xs text-white/45">Denúncia enviada. Obrigado por avisar.</p>
  if (state === 'idle')
    return (
      <button type="button" onClick={() => setState('open')} className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-white/45 hover:text-white/75">
        <Flag className="size-3.5" /> Denunciar esta sessão
      </button>
    )
  return (
    <Box>
      <label className="text-xs font-bold text-white/60" htmlFor="report-reason">
        O que há de errado com esta sessão?
      </label>
      <textarea
        id="report-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        rows={2}
        className="mt-2 w-full resize-none rounded-xl border border-white/15 bg-abyss/60 px-3 py-2 text-base outline-none focus:border-swell sm:text-sm"
      />
      <div className="mt-2 flex justify-end gap-3">
        <button type="button" onClick={() => setState('idle')} className="text-sm text-white/55">
          Cancelar
        </button>
        <Button
          type="button"
          disabled={!reason.trim()}
          onClick={async () => {
            await authRequest('/api/reports', { method: 'POST', body: { targetType: 'session', targetId: sessionId, reason } })
            setState('sent')
          }}
        >
          Enviar denúncia
        </Button>
      </div>
    </Box>
  )
}

function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <main className="page-in relative min-h-full">
      <div className="mx-auto max-w-[560px] space-y-4 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/feed'))}
          className="flex items-center gap-1 rounded-full bg-abyss/45 px-3 py-1.5 text-sm font-semibold text-white/75 hover:bg-abyss/65"
        >
          <ChevronLeft className="size-4" /> Voltar
        </button>
        {children}
      </div>
    </main>
  )
}

function Box({ children }: { children: ReactNode }) {
  return <section className="rounded-3xl border border-white/12 bg-abyss/55 p-4 backdrop-blur-sm">{children}</section>
}
