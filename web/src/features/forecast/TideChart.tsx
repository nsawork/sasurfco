import { useId } from 'react'
import type { ForecastHour, TideExtreme } from './forecastApi'
import { formatHour, formatNumber } from './forecastFormat'

interface Props {
  hours: ForecastHour[]
  tides: TideExtreme[]
  selected: number
}

const W = 1000
const H = 100

/**
 * Curva da maré estimada, na mesma linha do tempo do gráfico das ondas (a hora escolhida lá aparece aqui).
 * Bolinhas cheias = maré cheia, vazadas = seca, com o horário.
 */
export function TideChart({ hours, tides, selected }: Props) {
  const gradientId = useId()
  const levels = hours.map((h) => h.seaLevelM)
  const known = levels.filter((v): v is number => v != null)
  if (known.length < 2 || hours.length < 2) return null

  const min = Math.min(...known)
  const max = Math.max(...known)
  const range = Math.max(0.2, max - min)
  const start = new Date(hours[0].timeUtc).getTime()
  const span = new Date(hours[hours.length - 1].timeUtc).getTime() - start
  const x = (iso: string) => ((new Date(iso).getTime() - start) / span) * W
  const y = (v: number) => H - 8 - ((v - min) / range) * (H - 34)

  const line = hours
    .map((h) => (h.seaLevelM == null ? null : `${x(h.timeUtc).toFixed(1)} ${y(h.seaLevelM).toFixed(1)}`))
    .map((p, i, all) => (p == null ? '' : `${i === 0 || all[i - 1] == null ? 'M' : 'L'}${p}`))
    .join(' ')
  const shown = tides.filter((t) => x(t.timeUtc) >= 0 && x(t.timeUtc) <= W)
  const sx = x(hours[selected].timeUtc)

  return (
    <div className="mt-3 border-t border-white/10 pt-3 pl-11">
      <p className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-200/80 uppercase">
        Maré estimada
        <span className="font-normal tracking-normal text-white/40 normal-case">nível do mar em relação ao médio · horários aproximados</span>
      </p>
      <div className="relative h-24">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#34d399" stopOpacity="0.3" />
              <stop offset="1" stopColor="#34d399" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" stroke="#a7f3d0" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <line x1={sx} y1={0} x2={sx} y2={H} stroke="rgb(255 255 255 / 0.35)" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* Cheias e secas (em HTML para as bolinhas e os textos não esticarem) */}
        {shown.map((t) => (
          <div
            key={t.timeUtc}
            className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center"
            style={{ left: `${(x(t.timeUtc) / W) * 100}%`, top: `${(y(t.heightM) / H) * 100}%` }}
          >
            <span
              className={`size-2.5 -translate-y-1/2 rounded-full border-2 border-emerald-200 ${t.isHigh ? 'bg-emerald-400' : 'bg-abyss'}`}
              title={`${t.isHigh ? 'Cheia' : 'Seca'} ${formatHour(t.timeUtc)} · ${formatNumber(t.heightM)} m`}
            />
            <span
              className={`absolute text-[10px] font-bold whitespace-nowrap text-emerald-100/80 ${t.isHigh ? 'bottom-3' : 'top-2'} hidden sm:block`}
            >
              {formatHour(t.timeUtc)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
