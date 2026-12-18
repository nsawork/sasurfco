import { Heart, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/ui'
import { ApiError } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { formatNumber } from '../forecast/forecastFormat'
import { timeAgo, type SessionAuthor } from './sessionApi'

export interface Comment {
  id: string
  author: SessionAuthor
  text: string
  createdAtUtc: string
  updatedAtUtc: string | null
  authorScore: number | null
  isMine: boolean
  canDelete: boolean
  /** Preenchido nas respostas: o comentário respondido. */
  parentId: string | null
  likeCount: number
  likedByMe: boolean
}

interface Props {
  sessionId: string
  comments: Comment[]
  onChange(comments: Comment[]): void
}

const shadow = '[text-shadow:0_1px_3px_rgb(0_0_0/0.85)]'

/**
 * Comentários direto no fundo da página, sem caixa (estilo Instagram). Cada um tem curtir e "Responder";
 * as respostas aparecem logo abaixo do comentário respondido, do outro lado (à direita).
 */
export function SessionComments({ sessionId, comments, onChange }: Props) {
  const { state, authRequest } = useAuth()
  const navigate = useNavigate()
  const loggedIn = state.status === 'authenticated'
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const topLevel = comments.filter((c) => !c.parentId)
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id)

  function startReply(comment: Comment) {
    if (!loggedIn) {
      navigate('/entrar', { state: { from: `/sessoes/${sessionId}` } })
      return
    }
    setReplyTo(comment)
    inputRef.current?.focus()
    inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  async function toggleLike(comment: Comment) {
    if (!loggedIn) {
      navigate('/entrar', { state: { from: `/sessoes/${sessionId}` } })
      return
    }
    const liked = !comment.likedByMe
    const update = (c: Comment) => (c.id === comment.id ? { ...c, likedByMe: liked, likeCount: c.likeCount + (liked ? 1 : -1) } : c)
    // Muda na tela na hora e confirma com a API; se falhar, volta como estava.
    onChange(comments.map(update))
    try {
      await authRequest(`/api/comments/${comment.id}/like`, { method: liked ? 'PUT' : 'DELETE' })
    } catch {
      onChange(comments)
    }
  }

  async function remove(comment: Comment) {
    await authRequest(`/api/comments/${comment.id}`, { method: 'DELETE' })
    // As respostas saem junto com o comentário de cima.
    onChange(comments.filter((c) => c.id !== comment.id && c.parentId !== comment.id))
  }

  const rowProps = { onLike: toggleLike, onReply: startReply, onDelete: remove }

  return (
    <section className="px-1">
      <h2 className={`text-xs font-extrabold tracking-[0.14em] text-white/60 uppercase ${shadow}`}>Comentários · {comments.length}</h2>
      <ul className="mt-1">
        {topLevel.map((c) => (
          <li key={c.id}>
            <CommentRow comment={c} {...rowProps} />
            {repliesOf(c.id).length > 0 && (
              <ul className="ml-10 sm:ml-14">
                {repliesOf(c.id).map((r) => (
                  <li key={r.id}>
                    <CommentRow comment={r} isReply {...rowProps} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {comments.length === 0 && <li className={`py-3 text-sm text-white/60 ${shadow}`}>Ninguém comentou ainda.</li>}
      </ul>
      {loggedIn && (
        <CommentForm
          sessionId={sessionId}
          replyTo={replyTo}
          inputRef={inputRef}
          onCancelReply={() => setReplyTo(null)}
          onAdded={(c) => {
            onChange([...comments, c])
            setReplyTo(null)
          }}
        />
      )}
    </section>
  )
}

interface RowProps {
  comment: Comment
  isReply?: boolean
  onLike(comment: Comment): void
  onReply(comment: Comment): void
  onDelete(comment: Comment): void
}

/** Uma linha: foto, @nome e texto, embaixo "há 2 h · Responder · deu 8,5", coração à direita. Resposta = espelhada. */
function CommentRow({ comment: c, isReply = false, onLike, onReply, onDelete }: RowProps) {
  return (
    <div className={`flex gap-3 py-2.5 text-sm ${shadow} ${isReply ? 'flex-row-reverse text-right' : ''}`}>
      <Link to={`/u/${c.author.username}`} className="shrink-0">
        <Avatar name={c.author.displayName} url={c.author.avatarUrl} size={isReply ? 28 : 34} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="leading-snug">
          <Link to={`/u/${c.author.username}`} className="font-extrabold hover:underline">
            @{c.author.username}
          </Link>{' '}
          <span className="break-words text-white/90">{c.text}</span>
        </p>
        <p className={`mt-1 flex flex-wrap gap-x-3.5 text-[11.5px] font-semibold text-white/55 ${isReply ? 'justify-end' : ''}`}>
          <span>{timeAgo(c.createdAtUtc)}</span>
          {c.updatedAtUtc && <span>editado</span>}
          <button type="button" onClick={() => onReply(c)} className="font-bold text-white/70 hover:text-white">
            Responder
          </button>
          {c.authorScore != null && <span className="font-bold text-sky-300">deu {formatNumber(c.authorScore)}</span>}
          {c.canDelete && (
            <button type="button" onClick={() => onDelete(c)} className="hover:text-rose-300">
              apagar
            </button>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onLike(c)}
        aria-pressed={c.likedByMe}
        aria-label={c.likedByMe ? 'Descurtir comentário' : 'Curtir comentário'}
        className="flex w-7 shrink-0 flex-col items-center pt-1 text-[11px] font-bold text-white/60"
      >
        <Heart className={`size-4 transition ${c.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-white/70 hover:text-white'}`} />
        {c.likeCount > 0 && c.likeCount}
      </button>
    </div>
  )
}

interface FormProps {
  sessionId: string
  replyTo: Comment | null
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  onCancelReply(): void
  onAdded(comment: Comment): void
}

function CommentForm({ sessionId, replyTo, inputRef, onCancelReply, onAdded }: FormProps) {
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
      onAdded(await authRequest<Comment>(`/api/sessions/${sessionId}/comments`, { method: 'POST', body: { text, parentId: replyTo?.id ?? null } }))
      setText('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível comentar.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-3">
      {replyTo && (
        <p className="mb-1.5 flex items-center gap-2 px-2 text-xs font-semibold text-white/70">
          Respondendo <b className="text-white">@{replyTo.author.username}</b>
          <button type="button" onClick={onCancelReply} aria-label="Cancelar resposta" className="grid size-5 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <X className="size-3" />
          </button>
        </p>
      )}
      <div className="flex items-end gap-2 rounded-[26px] border border-white/15 bg-abyss/60 p-1.5 pl-4 backdrop-blur-sm focus-within:border-swell">
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={1}
          maxLength={1000}
          placeholder={replyTo ? `Responder @${replyTo.author.username}…` : 'Escreva um comentário…'}
          aria-label="Comentário"
          className="min-h-9 flex-1 resize-none bg-transparent py-2 text-base text-white outline-none placeholder:text-white/40 sm:text-sm"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="h-9 shrink-0 rounded-full bg-sky-400 px-4 text-sm font-extrabold text-abyss transition hover:bg-sky-300 disabled:opacity-40"
        >
          {sending ? '…' : 'Enviar'}
        </button>
      </div>
      {error && <p className="mt-1 px-2 text-xs text-rose-300">{error}</p>}
    </form>
  )
}
