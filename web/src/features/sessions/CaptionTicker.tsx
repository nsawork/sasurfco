import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/ui'
import type { Session, SessionAuthor } from './sessionApi'

interface Line {
  author: SessionAuthor
  text: string
  isCaption: boolean
}

const INTERVAL_MS = 3500
const shadow = '[text-shadow:0_1px_3px_rgb(0_0_0/0.95),0_0_12px_rgb(0_0_0/0.7)]'

/**
 * Embaixo da foto: a legenda e, se houver comentários, eles vão passando um de cada vez (sobem como
 * letreiro), com a fotinho de quem comentou e bolinhas mostrando em qual está. Volta ao começo no fim.
 * Com rotate=false (ou um item só) fica parado, como uma legenda normal.
 */
export function CaptionTicker({ session, to, rotate = true }: { session: Session; to: string; rotate?: boolean }) {
  const lines: Line[] = [
    ...(session.caption ? [{ author: session.author, text: session.caption, isCaption: true }] : []),
    // A API manda do mais novo para o mais antigo; aqui passam na ordem em que foram escritos.
    ...(rotate ? [...session.recentComments].reverse().map((c) => ({ ...c, isCaption: false })) : []),
  ]
  const [step, setStep] = useState({ index: 0, previous: -1 })
  const moving = lines.length > 1

  useEffect(() => {
    if (!moving) return
    const timer = setInterval(() => setStep((s) => ({ index: (s.index + 1) % lines.length, previous: s.index })), INTERVAL_MS)
    return () => clearInterval(timer)
  }, [moving, lines.length])

  if (lines.length === 0) return null
  const index = step.index % lines.length
  const commentsCount = lines.filter((l) => !l.isCaption).length
  const commentNumber = lines.slice(0, index + 1).filter((l) => !l.isCaption).length

  return (
    <Link to={to} className={`mt-2 block text-sm leading-snug ${shadow}`}>
      {/* Altura fixa de 2 linhas: trocar de comentário não mexe no resto do cartão */}
      <span className="relative block h-[2.95em] overflow-hidden">
        {moving && step.previous >= 0 && step.previous < lines.length && (
          <TickerLine key={`out-${step.previous}-${index}`} line={lines[step.previous]} className="ticker-out" />
        )}
        <TickerLine key={`in-${index}`} line={lines[index]} className={moving && step.previous >= 0 ? 'ticker-in' : ''} />
      </span>
      {moving && (
        <span className="mt-1 flex items-center gap-2 text-[10.5px] font-bold tracking-wider text-white/60 uppercase">
          {lines[index].isCaption ? 'Legenda' : `Comentário ${commentNumber} de ${commentsCount}`}
          <span className="flex gap-1">
            {lines.map((_, i) => (
              <span key={i} className={`size-[5px] rounded-full transition-colors ${i === index ? 'bg-white' : 'bg-white/35'}`} />
            ))}
          </span>
        </span>
      )}
    </Link>
  )
}

function TickerLine({ line, className }: { line: Line; className: string }) {
  return (
    <span className={`absolute inset-0 line-clamp-2 ${className}`}>
      {!line.isCaption && (
        <span className="mr-1.5 inline-block h-[18px] align-[-4px] leading-none">
          <Avatar name={line.author.displayName} url={line.author.avatarUrl} size={18} />
        </span>
      )}
      <b>@{line.author.username}</b> <span className="text-white/85">{line.text}</span>
    </span>
  )
}
