import { Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { NotificationButton } from '../notifications/NotificationButton'
import { SessionCard } from '../sessions/SessionCard'
import type { Session, SessionPage } from '../sessions/sessionApi'

type Tab = 'explore' | 'following'

const TABS: { id: Tab; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'following', label: 'Seguindo' },
]

/** /feed — Explore (todas as sessões públicas) e Seguindo (só de quem você segue). */
export function FeedPage() {
  const { state } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('aba') === 'seguindo' ? 'following' : 'explore'

  return (
    <main className="page-in relative min-h-full">
      <div className="mx-auto max-w-[560px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
        <div className="flex items-end justify-between gap-4 border-b border-white/15">
          <div className="flex gap-6" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setParams(t.id === 'following' ? { aba: 'seguindo' } : {}, { replace: true })}
                className={`relative pt-1 pb-2.5 text-[15px] font-bold transition ${tab === t.id ? 'text-white' : 'text-white/55 hover:text-white/85'}`}
              >
                {t.label}
                {tab === t.id && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgb(56_189_248/0.9)]" />}
              </button>
            ))}
          </div>
          <div className="mb-2 flex items-center gap-2.5">
            <NotificationButton />
            <Link
              to="/sessoes/nova"
              className="flex items-center gap-1.5 rounded-full bg-linear-to-r from-sky-400 to-sky-500 px-3.5 py-1.5 text-sm font-bold shadow-lg shadow-sky-500/25 hover:from-sky-300 hover:to-sky-400"
            >
              <Plus className="size-4" /> Sessão
            </Link>
          </div>
        </div>

        <div className="mt-5">
          {state.status === 'loading' ? null : tab === 'following' && state.status === 'anonymous' ? (
            <Message>
              Entre na sua conta para ver as sessões de quem você segue.
              <Link to="/entrar" state={{ from: '/feed?aba=seguindo' }} className="mt-3 block font-bold text-swell hover:underline">
                Entrar
              </Link>
            </Message>
          ) : (
            // key: ao trocar de aba a lista "renasce" limpa, já começando em "carregando".
            <FeedList key={tab} tab={tab} />
          )}
        </div>
      </div>
    </main>
  )
}

/** Lista de uma aba: carrega a primeira página e busca as próximas ao chegar perto do fim. */
function FeedList({ tab }: { tab: Tab }) {
  const { authRequest } = useAuth()
  const [items, setItems] = useState<Session[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'idle' | 'more' | 'end' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const sentinel = useRef<HTMLDivElement>(null)

  // Busca uma página; o estado só muda quando a resposta chega (dentro do .then).
  const fetchPage = useCallback(
    (after: string | null) =>
      authRequest<SessionPage>(`/api/feed?tab=${tab}${after ? `&cursor=${after}` : ''}`).then(
        (page) => {
          setItems((current) => (after ? [...current, ...page.items] : page.items))
          setCursor(page.nextCursor)
          setStatus(page.nextCursor ? 'idle' : 'end')
        },
        (e: unknown) => {
          setError(e instanceof ApiError ? e.message : 'Não foi possível carregar o feed.')
          setStatus('error')
        },
      ),
    [authRequest, tab],
  )

  useEffect(() => {
    fetchPage(null)
  }, [fetchPage])

  // Chegou perto do fim da lista: busca a próxima página.
  useEffect(() => {
    const el = sentinel.current
    if (!el || status !== 'idle' || !cursor) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setStatus('more')
        fetchPage(cursor)
      },
      { rootMargin: '600px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [cursor, status, fetchPage])

  const replace = (updated: Session) => setItems((current) => current.map((s) => (s.id === updated.id ? updated : s)))

  return (
    <div className="space-y-5">
      {status === 'loading' && <Message>Carregando…</Message>}
      {status === 'error' && <Message>{error}</Message>}
      {status === 'end' && items.length === 0 && (
        <Message>
          {tab === 'following'
            ? 'Quem você segue ainda não publicou nada. Siga surfistas pelo perfil deles ou veja o Explore.'
            : 'Nenhuma sessão publicada ainda. Que tal ser o primeiro?'}
        </Message>
      )}

      {items.map((session) => (
        <SessionCard key={session.id} session={session} onChange={replace} />
      ))}

      <div ref={sentinel} />
      {status === 'more' && <p className="text-center text-sm text-white/50">Carregando mais…</p>}
      {status === 'end' && items.length > 0 && <p className="text-center text-xs text-white/35">Você chegou ao fim 🤙</p>}
    </div>
  )
}

function Message({ children }: { children: ReactNode }) {
  return <div className="rounded-3xl border border-white/12 bg-abyss/50 px-6 py-8 text-center text-sm text-white/70">{children}</div>
}
