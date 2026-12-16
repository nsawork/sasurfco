import { useId, useMemo, type PointerEvent } from 'react'
import type { ForecastHour } from './forecastApi'
import { formatHour, formatNumber } from './forecastFormat'

interface Props {
  hours: ForecastHour[]
  selected: number
  onSelect(index: number): void
}

const W = 1000
const H = 220

/**
 * Curva da altura das ondas ao longo dos dias. Passar o dedo/mouse escolhe a hora
 * (o resto da página mostra os detalhes dela). Os textos ficam em HTML por cima do SVG,
 * assim não deformam quando o gráfico estica na largura da tela.
 */
export function WaveChart({ hours, selected, onSelect }: Props) {
  const gradientId = useId()

  const { points, max, min, midnights } = useMemo(() => {
    const values = hours.map((h) => h.waveHeightM ?? 0)
    const top = Math.max(...values)
    const bottom = Math.min(...values)
    const range = Math.max(0.2, top - bottom)
    const pts = values.map((v, i) => [
      (i / Math.max(1, hours.length - 1)) * W,
      H - 18 - ((v - bottom) / range) * (H - 56),
    ])
    const days = hours
      .map((h, i) => ({ i, date: new Date(h.timeUtc) }))
      .filter(({ date, i }) => i > 0 && date.getHours() === 0)
    return { points: pts, max: top, min: bottom, midnights: days }
  }, [hours])

  if (hours.length < 2) return null

  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const [sx, sy] = points[selected] ?? points[0]

  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    onSelect(Math.round(ratio * (hours.length - 1)))
  }

  return (
    <div
      className="relative h-56 w-full touch-pan-y select-none sm:h-64"
      onPointerMove={pick}
      onPointerDown={pick}
      role="slider"
      aria-label="Escolher a hora da previsão"
      aria-valuemin={0}
      aria-valuemax={hours.length - 1}
      aria-valuenow={selected}
      aria-valuetext={`${formatHour(hours[selected].timeUtc)}: ${formatNumber(hours[selected].waveHeightM)} m`}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onSelect(Math.min(hours.length - 1, selected + 1))
        if (e.key === 'ArrowLeft') onSelect(Math.max(0, selected - 1))
      }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#38bdf8" stopOpacity="0.55" />
            <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {midnights.map(({ i }) => (
          <line key={i} x1={points[i][0]} y1={0} x2={points[i][0]} y2={H} stroke="rgb(255 255 255 / 0.14)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="#7dd3fc" strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <line x1={sx} y1={0} x2={sx} y2={H} stroke="rgb(255 255 255 / 0.35)" vectorEffect="non-scaling-stroke" />
      </svg>

      {/* Bolinha da hora escolhida (em HTML para continuar redonda) */}
      <span
        className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-sky-500 shadow-[0_0_14px_rgb(56_189_248/0.9)]"
        style={{ left: `${(sx / W) * 100}%`, top: `${(sy / H) * 100}%` }}
      />

      {midnights.map(({ i, date }) => (
        <span
          key={i}
          className="pointer-events-none absolute top-1 pl-1.5 text-[11px] font-semibold text-white/55 capitalize"
          style={{ left: `${(points[i][0] / W) * 100}%` }}
        >
          {date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })}
        </span>
      ))}
      <span className="pointer-events-none absolute right-1 bottom-1 text-[11px] text-white/45">
        máx {formatNumber(max)} m · mín {formatNumber(min)} m
      </span>
    </div>
  )
}
