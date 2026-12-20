import { useId, useMemo, type PointerEvent } from 'react'
import type { ForecastHour } from './forecastApi'
import { formatHour, formatNumber, niceScale } from './forecastFormat'

interface Props {
  hours: ForecastHour[]
  selected: number
  onSelect(index: number): void
}

const W = 1000
const H = 220
const TOP_GAP = 26 // espaço para os nomes dos dias

/**
 * Curva da altura das ondas ao longo dos dias, com régua em metros à esquerda.
 * Passar o dedo/mouse escolhe a hora (o resto da página mostra os detalhes dela).
 * Os textos ficam em HTML por cima do SVG, assim não deformam quando o gráfico estica.
 */
export function WaveChart({ hours, selected, onSelect }: Props) {
  const gradientId = useId()

  const { points, top, ticks, midnights } = useMemo(() => {
    const values = hours.map((h) => h.waveHeightM ?? 0)
    const scale = niceScale(Math.max(...values, 0))
    const y = (v: number) => H - (v / scale.top) * (H - TOP_GAP)
    const pts = values.map((v, i) => [(i / Math.max(1, hours.length - 1)) * W, y(v)])
    const days = hours
      .map((h, i) => ({ i, date: new Date(h.timeUtc) }))
      .filter(({ date, i }) => i > 0 && date.getHours() === 0)
    return { points: pts, top: scale.top, ticks: scale.ticks, midnights: days }
  }, [hours])

  if (hours.length < 2) return null

  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const [sx, sy] = points[selected] ?? points[0]
  const tickY = (v: number) => H - (v / top) * (H - TOP_GAP)

  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    onSelect(Math.round(ratio * (hours.length - 1)))
  }

  return (
    <div className="flex gap-2">
      {/* Régua em metros */}
      <div className="relative h-56 w-9 shrink-0 sm:h-64" aria-hidden="true">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-0 -translate-y-1/2 text-[10px] font-semibold text-white/50 tabular-nums"
            style={{ top: `${(tickY(t) / H) * 100}%` }}
          >
            {formatNumber(t)} m
          </span>
        ))}
      </div>

      <div
        className="relative h-56 min-w-0 flex-1 touch-pan-y select-none sm:h-64"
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
          {/* Linhas-guia da régua (a do zero mais forte) */}
          {ticks.map((t) => (
            <line
              key={t}
              x1={0}
              y1={tickY(t)}
              x2={W}
              y2={tickY(t)}
              stroke={t === 0 ? 'rgb(255 255 255 / 0.3)' : 'rgb(255 255 255 / 0.09)'}
              vectorEffect="non-scaling-stroke"
            />
          ))}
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

        {/* Nome do dia só se couber (perto da borda direita ele sairia da tela) */}
        {midnights.filter(({ i }) => points[i][0] / W < 0.9).map(({ i, date }) => (
          <span
            key={i}
            className="pointer-events-none absolute top-0 pl-1.5 text-[11px] font-semibold text-white/55 capitalize"
            style={{ left: `${(points[i][0] / W) * 100}%` }}
          >
            {date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })}
          </span>
        ))}
      </div>
    </div>
  )
}
