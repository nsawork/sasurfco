import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import type { Comment } from './SessionComments'
import type { Session } from './sessionApi'

/**
 * Campo "Adicione um comentário…" embaixo de cada postagem do feed: comenta sem abrir a sessão. O comentário novo
 * já entra no letreiro de comentários do cartão e no contador. Sem login, tocar no campo leva ao login.
 */
export function FeedCommentBox({ session, onChange }: { session: Session; onChange(session: Session): void }) {
  const { state, authRequest } = useAuth()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const me = state.status === 'authenticated' ? state.user : null

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!me) return navigate('/entrar', { state: { from: '/feed' } })
    if (!text.trim() || sending) return
    setSending(true)
    setError(null)
    try {
      const added = await authRequest<Comment>(`/api/sessions/${session.id}/comments`, { method: 'POST', body: { text: text.trim(), parentId: null } })
      onChange({
        ...session,
        commentCount: session.commentCount + 1,
        recentComments: [{ author: added.author, text: added.text }, ...session.recentComments].slice(0, 5),
      })
      setText('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível comentar.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-2.5 [text-shadow:none]">
      <label className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] py-1.5 pr-1.5 pl-2 focus-within:border-sky-400/60">
        {me && <Avatar name={me.displayName} url={me.avatarUrl} size={24} />}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => !me && navigate('/entrar', { state: { from: '/feed' } })}
          maxLength={1000}
          placeholder="Adicione um comentário…"
          aria-label={`Comentar na sessão de ${session.author.displayName}`}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-white/45 sm:text-sm"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="shrink-0 rounded-full px-3 py-1 text-sm font-bold text-sky-300 hover:bg-white/10 disabled:text-white/30 disabled:hover:bg-transparent"
        >
          {sending ? 'Enviando…' : 'Enviar'}
        </button>
      </label>
      {error && <p className="mt-1 px-2 text-xs text-rose-300">{error}</p>}
    </form>
  )
}
