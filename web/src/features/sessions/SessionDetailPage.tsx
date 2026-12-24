import { Camera, ChevronLeft, Flag, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { Button, FormAlert } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { NewAchievements } from '../achievements/NewAchievements'
import { formatNumber } from '../forecast/forecastFormat'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { SessionCard } from './SessionCard'
import { SessionComments, type Comment } from './SessionComments'
import { SessionSeaCard } from './SessionSeaCard'
import { formatScore, type Session } from './sessionApi'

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
  const justPublished = (useLocation().state as { justPublished?: boolean } | null)?.justPublished === true
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (auth.status === 'loading') return // espera saber quem está vendo (curtida e nota "minhas")
    // Sem login não busca os comentários: a sessão vem com cadeado e a API só mostra comentários para quem entrou.
    const comments = auth.status === 'authenticated' ? authRequest<Comment[]>(`/api/sessions/${id}/comments`) : Promise.resolve([])
    Promise.all([authRequest<Session>(`/api/sessions/${id}`), comments]).then(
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
    setDeleting(true)
    try {
      await authRequest(`/api/sessions/${session.id}`, { method: 'DELETE' })
      navigate('/feed', { replace: true })
    } catch {
      setDeleting(false)
    }
  }

  return (
    <Shell>
      {/* Acabou de publicar: avisa as conquistas que esta sessão deu, com o botão de postar. */}
      {session.isMine && justPublished && <NewAchievements sessionId={session.id} />}
      <SessionCard session={session} onChange={setSession} rotateComments={false} showSea={false} inDetail />

      {/* Comentários logo abaixo das fotos */}
      <SessionComments sessionId={session.id} comments={comments} onChange={setComments} />

      {session.isMine ? (
        <Box>
          <p className="text-sm text-white/70">
            Esta é a sua sessão — quem vê dá a nota.{' '}
            {session.visibility === 'private' && <span className="text-amber-200/80">Só você vê esta sessão.</span>}
          </p>
          {/* Na mesma linha: apagar de um lado; do outro, a imagem para o Instagram (story ou feed, só com foto). */}
          <div className="mt-3 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setConfirming(true)} className="flex items-center gap-1.5 text-sm font-semibold text-rose-300 hover:text-rose-200">
              <Trash2 className="size-4" /> Apagar sessão
            </button>
            {session.photoUrls.length > 0 && (
              <Link
                to={`/sessoes/${session.id}/story`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
              >
                <Camera className="size-4" /> Story / Feed
              </Link>
            )}
          </div>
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

      <SessionSeaCard session={session} />

      {loggedIn && !session.isMine && <ReportLink sessionId={session.id} />}

      {confirming && (
        <ConfirmSheet
          title="Apagar esta sessão?"
          text="As fotos, curtidas, comentários e notas somem junto. Não dá para desfazer."
          confirmLabel="Apagar sessão"
          busy={deleting}
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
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
          <p className="mt-0.5 text-xs text-white/50">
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
      <div className="mt-1 flex justify-between text-[11px] text-white/50">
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
function ReportLink({ sessionId }: { sessionId: string }) {
  const { authRequest } = useAuth()
  const [state, setState] = useState<'idle' | 'open' | 'sent'>('idle')
  const [reason, setReason] = useState('')

  if (state === 'sent') return <p className="text-center text-xs text-white/50">Denúncia enviada. Obrigado por avisar.</p>
  if (state === 'idle')
    return (
      <button type="button" onClick={() => setState('open')} className="mx-auto flex items-center gap-1.5 text-xs font-semibold text-white/50 hover:text-white/75">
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
