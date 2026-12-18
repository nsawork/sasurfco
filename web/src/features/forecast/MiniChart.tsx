import { useId, type KeyboardEvent, type PointerEvent } from 'react'
import { formatHour, formatNumber, niceScale } from './forecastFormat'

interface Props {
  heights: (number | null)[]
  times: string[]
  index: number
  onChange(index: number): void
  /** Mais baixo no celular (cartão do mapa); no computador continua igual. */
  compactOnPhone?: boolean
  /**
   * Fixo numa hora (ex.: a hora da sessão): não dá para arrastar e mostra um quadradinho com a altura
   * em cima do ponto. As marcas embaixo começam em "00h" em vez de "Agora".
   */
  locked?: boolean
  /** Sem as horas embaixo nem o "1 m" (versão pequenininha, no resumo do feed). */
  bare?: boolean
}

/** Gráfico das próximas horas com régua a partir do zero; passar o dedo/mouse escolhe a hora. */
export function MiniChart({ heights, times, index, onChange, compactOnPhone = false, locked = false, bare = false }: Props) {
  const gradientId = useId()
  const W = 400
  const H = 64
  const { top } = niceScale(Math.max(...heights.map((v) => v ?? 0), 0))
  const y = (v: number) => H - (v / top) * (H - 6)
  const pts = heights.map((v, i) => [(i / Math.max(1, heights.length - 1)) * W, y(v ?? 0)])
  const oneMeterY = y(1)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const [sx, sy] = pts[index] ?? pts[0]

  function pick(event: PointerEvent<HTMLDivElement>) {
    if (locked) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    onChange(Math.round(ratio * (heights.length - 1)))
  }

  return (
    <div>
      <div
        className={`relative touch-pan-y select-none lg:h-16 ${compactOnPhone ? 'h-10' : 'h-16'}`}
        onPointerMove={pick}
        onPointerDown={pick}
        {...(locked
          ? { role: 'img', 'aria-label': `Ondas às ${formatHour(times[index])}: ${formatNumber(heights[index] ?? null)} m` }
          : {
              role: 'slider',
              'aria-label': 'Hora da previsão',
              'aria-valuemin': 0,
              'aria-valuemax': heights.length - 1,
              'aria-valuenow': index,
              'aria-valuetext': `${formatHour(times[index])}: ${formatNumber(heights[index] ?? null)} m`,
              tabIndex: 0,
              onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                if (e.key === 'ArrowRight') onChange(Math.min(heights.length - 1, index + 1))
                if (e.key === 'ArrowLeft') onChange(Math.max(0, index - 1))
              },
            })}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#38bdf8" stopOpacity="0.5" />
              <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1={0} y1={H} x2={W} y2={H} stroke="rgb(255 255 255 / 0.25)" vectorEffect="non-scaling-stroke" />
          {/* Referência quase invisível no 1 m, para ter noção do tamanho. */}
          <line x1={0} y1={oneMeterY} x2={W} y2={oneMeterY} stroke="rgb(255 255 255 / 0.14)" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" stroke="#7dd3fc" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <line x1={sx} y1={0} x2={sx} y2={H} stroke="rgb(255 255 255 / 0.3)" vectorEffect="non-scaling-stroke" />
        </svg>
        <span
          className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-white bg-sky-500 shadow-[0_0_12px_rgb(56_189_248/0.9)]"
          style={{ left: `${(sx / W) * 100}%`, top: `${(sy / H) * 100}%` }}
        />
        {locked && (
          // Quadradinho com a altura daquela hora, logo acima do ponto.
          <span
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md border border-sky-300/40 bg-abyss/90 px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-white tabular-nums shadow-lg shadow-black/40"
            style={{ left: `clamp(22px, ${(sx / W) * 100}%, calc(100% - 22px))`, top: `calc(${(sy / H) * 100}% - 12px)` }}
          >
            {formatNumber(heights[index] ?? null)} m
          </span>
        )}
        {!bare && (
        <span
          className="pointer-events-none absolute right-0 -translate-y-full pb-0.5 text-[10px] text-white/30"
          style={{ top: `${(oneMeterY / H) * 100}%` }}
        >
          1 m
        </span>
        )}
      </div>
      {!bare && (
      <div className="mt-1 flex justify-between text-[10px] text-white/45">
        {times
          .filter((_, i) => i % 6 === 0)
          .map((t, i) => (
            <span key={t}>{i === 0 && !locked ? 'Agora' : `${formatHour(t).slice(0, 2)}h`}</span>
          ))}
      </div>
      )}
    </div>
  )
}
