import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/ui'
import type { Session, SessionAuthor } from './sessionApi'

interface CommentLine {
  author: SessionAuthor
  text: string
}

const INTERVAL_MS = 3500
const shadow = '[text-shadow:0_1px_3px_rgb(0_0_0/0.95),0_0_12px_rgb(0_0_0/0.7)]'

/**
 * Embaixo da foto: a legenda fica fixa e, logo abaixo, os comentários vão passando um de cada vez
 * (sobem como letreiro), com a fotinho de quem comentou e bolinhas mostrando em qual está.
 * Com rotate=false (página da sessão, onde os comentários já estão logo abaixo) só a legenda aparece.
 * Na página da sessão (expanded/onOverflow), a legenda cortada abre inteira pelo "ver mais" do cartão.
 */
export function CaptionTicker({ session, to, rotate = true, expanded = false, onOverflow }: {
  session: Session
  to: string
  rotate?: boolean
  /** Legenda inteira, sem o corte de 2 linhas. */
  expanded?: boolean
  /** Avisa se a legenda passa das 2 linhas (para mostrar o "ver mais"). Sem isso, tocar na legenda abre a sessão. */
  onOverflow?(overflows: boolean): void
}) {
  // A API manda do mais novo para o mais antigo; aqui passam na ordem em que foram escritos.
  const comments: CommentLine[] = rotate ? [...session.recentComments].reverse() : []
  const [step, setStep] = useState({ index: 0, previous: -1 })
  const moving = comments.length > 1
  const captionRef = useRef<HTMLParagraphElement>(null)

  // Mede se a legenda foi cortada (só com ela fechada: aberta, ela sempre cabe). Mede de novo se a tela mudar de largura.
  useLayoutEffect(() => {
    const el = captionRef.current
    if (!onOverflow || !el || expanded) return
    const measure = () => onOverflow(el.scrollHeight > el.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [onOverflow, expanded, session.caption])

  useEffect(() => {
    if (!moving) return
    const timer = setInterval(() => setStep((s) => ({ index: (s.index + 1) % comments.length, previous: s.index })), INTERVAL_MS)
    return () => clearInterval(timer)
  }, [moving, comments.length])

  if (!session.caption && comments.length === 0) return null
  const index = step.index % Math.max(1, comments.length)

  const className = `mt-2 block text-sm leading-snug ${shadow}`
  const content = (
    <>
      {session.caption && (
        <p ref={captionRef} className={expanded ? 'whitespace-pre-line' : 'line-clamp-2'}>
          <b>@{session.author.username}</b> <span className="text-white/85">{session.caption}</span>
        </p>
      )}
      {comments.length > 0 && (
        <>
          {/* Altura fixa: trocar de comentário não mexe no resto do cartão. Folga de 4 px para o anel da fotinho. */}
          <span className="relative mt-1.5 block h-[calc(2.75em+8px)] overflow-hidden">
            {moving && step.previous >= 0 && step.previous < comments.length && (
              <TickerLine key={`out-${step.previous}-${index}`} line={comments[step.previous]} className="ticker-out" />
            )}
            <TickerLine key={`in-${index}`} line={comments[index]} className={moving && step.previous >= 0 ? 'ticker-in' : ''} />
          </span>
          {moving && (
            <span className="mt-0.5 flex items-center gap-2 text-[10.5px] font-bold tracking-wider text-white/60 uppercase">
              Comentário {index + 1} de {comments.length}
              <span className="flex gap-1">
                {comments.map((_, i) => (
                  <span key={i} className={`size-[5px] rounded-full transition-colors ${i === index ? 'bg-white' : 'bg-white/35'}`} />
                ))}
              </span>
            </span>
          )}
        </>
      )}
    </>
  )

  // Na página da sessão não é link (já está nela): é só o texto, que o "ver mais" abre.
  return onOverflow ? <div className={className}>{content}</div> : <Link to={to} className={className}>{content}</Link>
}

function TickerLine({ line, className }: { line: CommentLine; className: string }) {
  return (
    <span className={`absolute inset-0 flex items-start gap-2.5 py-1 pl-1 ${className}`}>
      <Avatar name={line.author.displayName} url={line.author.avatarUrl} size={20} />
      <span className="line-clamp-2 min-w-0">
        <b>@{line.author.username}</b> <span className="text-white/85">{line.text}</span>
      </span>
    </span>
  )
}
