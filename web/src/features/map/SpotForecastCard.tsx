import { ChevronRight, Star } from 'lucide-react'
import { useId, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { Compass } from '../forecast/Compass'
import { tideAt } from '../forecast/tide'
import { TideClock } from '../forecast/TideClock'
import type { ForecastHour, MapForecast, TideExtreme } from '../forecast/forecastApi'
import { WIND_KINDS, cardinal, formatHour, formatNumber, niceScale } from '../forecast/forecastFormat'
import type { Spot } from '../spots/useSpots'

interface Props {
  spot: Spot
  /** Previsão de todos os picos (para o gráfico das 24 h); null enquanto carrega ou se falhar. */
  mapForecast: MapForecast | null
  /** Previsão detalhada do pico escolhido. */
  hours: ForecastHour[] | null
  /** Cheias e secas estimadas do pico escolhido. */
  tides: TideExtreme[]
  forecastError: string | null
  hourIndex: number
  onHourChange(index: number): void
  isFavorite: boolean
  canFavorite: boolean
  onToggleFavorite(): void
}

/**
 * Cartão do pico no mapa: uma barra larga e baixa (no celular, em linhas) com a altura da onda,
 * a bússola do swell/vento e o gráfico das próximas 24 h, que também serve para escolher a hora.
 */
export function SpotForecastCard(props: Props) {
  const { spot, mapForecast, hours, forecastError, hourIndex, onHourChange } = props
  const times = mapForecast?.timesUtc ?? []
  const heights = mapForecast?.spots.find((s) => s.slug === spot.slug)?.waveHeightsM ?? []
  const selectedTime = times[hourIndex]
  const hour = selectedTime ? hours?.find((h) => sameTime(h.timeUtc, selectedTime)) : undefined
  const tide = selectedTime ? tideAt(props.tides, selectedTime) : null
  const when = !selectedTime || hourIndex === 0 ? 'agora' : `${weekday(selectedTime)}, ${formatHour(selectedTime)}`

  return (
    <div className="glass rounded-[26px] p-4 shadow-2xl shadow-black/40 lg:px-6 lg:py-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-4">
        {/* Pico */}
        <div className="flex items-start justify-between gap-3 lg:w-44 lg:shrink-0 lg:flex-col lg:justify-start">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{spot.name}</h1>
            <p className="truncate text-sm text-white/60">{spot.region}</p>
          </div>
          {props.canFavorite && (
            <button
              type="button"
              onClick={props.onToggleFavorite}
              aria-pressed={props.isFavorite}
              aria-label={props.isFavorite ? 'Tirar dos favoritos' : 'Marcar como favorito'}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
            >
              <Star className={`size-5 ${props.isFavorite ? 'fill-amber-300 text-amber-300' : 'text-white/70'}`} />
            </button>
          )}
        </div>

        {/* Ondas + bússola + swell e vento */}
        {forecastError ? (
          <p className="rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/70 lg:flex-1">{forecastError}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:flex-nowrap lg:border-l lg:border-white/10 lg:pl-6">
            <div className="w-36 shrink-0 whitespace-nowrap">
              <p className="text-[11px] font-bold tracking-widest text-white/50 uppercase">Ondas · {when}</p>
              <p className="font-display text-5xl leading-none font-semibold tracking-tight">
                {hour ? formatNumber(hour.waveHeightM) : '…'}
                <span className="ml-1 text-lg font-medium text-white/55">m</span>
              </p>
              <p className="mt-1 text-xs text-white/60 tabular-nums">
                {hour ? `${formatNumber(hour.wavePeriodS, 0)} s · ${cardinal(hour.waveDirectionDeg)} · ` : ''}
                {hour && <span className="text-violet-200/90">{formatNumber(hour.energyJm2, 0)} J/m²</span>}
              </p>
            </div>
            <Compass swellFromDeg={hour?.swellDirectionDeg ?? hour?.waveDirectionDeg ?? null} windFromDeg={hour?.windDirectionDeg ?? null} size={80} />
            <TideClock angle={tide?.angle ?? null} size={80} />
            <dl className="grid min-w-0 basis-full grid-cols-3 gap-x-3 gap-y-2 text-sm tabular-nums lg:w-36 lg:shrink-0 lg:basis-auto lg:grid-cols-1">
              <div>
                <dt className="text-[11px] font-bold tracking-widest text-cyan-300 uppercase">● Swell</dt>
                <dd className="min-h-10 font-semibold lg:min-h-0 lg:truncate lg:whitespace-nowrap">
                  {hour ? `${formatNumber(hour.swellHeightM)} m · ${formatNumber(hour.swellPeriodS, 0)} s · ${cardinal(hour.swellDirectionDeg)}` : '…'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold tracking-widest text-orange-300 uppercase">
                  ● Vento{' '}
                  {hour?.windKind && (
                    <span title={WIND_KINDS[hour.windKind].hint} className={`font-semibold tracking-normal normal-case ${WIND_KINDS[hour.windKind].className}`}>
                      {WIND_KINDS[hour.windKind].label}
                    </span>
                  )}
                </dt>
                <dd className="min-h-10 font-semibold lg:min-h-0 lg:truncate lg:whitespace-nowrap">
                  {hour ? `${formatNumber(hour.windSpeedKmh, 0)} km/h · ${cardinal(hour.windDirectionDeg)} · raj. ${formatNumber(hour.windGustKmh, 0)}` : '…'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold tracking-widest text-emerald-300 uppercase">● Maré <span className="font-semibold tracking-normal normal-case text-white/40">estimada</span></dt>
                <dd className="min-h-10 font-semibold lg:min-h-0 lg:truncate lg:whitespace-nowrap">
                  {tide ? `${tide.rising ? '▲' : '▼'} ${tide.next.isHigh ? 'cheia' : 'seca'} ${formatHour(tide.next.timeUtc)}` : '—'}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* Próximas 24 h: tocar ou arrastar escolhe a hora */}
        {times.length > 1 && (
          <div className="min-w-0 lg:flex-1">
            <p className="mb-1 text-[11px] font-bold tracking-widest text-white/50 uppercase">Próximas 24 h</p>
            <MiniChart heights={heights} times={times} index={hourIndex} onChange={onHourChange} />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
        <div className="flex min-w-0 items-center gap-3">
          {mapForecast?.isStale && <p className="text-[11px] text-amber-200/80">Previsão pode estar desatualizada.</p>}
        </div>
        <Link
          to={`/ondas?spot=${encodeURIComponent(spot.slug)}`}
          className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-swell hover:underline"
        >
          Previsão completa
          <ChevronRight className="size-4" />
        </Link>
      </div>
    </div>
  )
}

/** Gráfico das próximas horas com régua a partir do zero; passar o dedo/mouse escolhe a hora. */
function MiniChart({ heights, times, index, onChange }: { heights: (number | null)[]; times: string[]; index: number; onChange(i: number): void }) {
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
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    onChange(Math.round(ratio * (heights.length - 1)))
  }

  return (
    <div>
      <div
        className="relative h-16 touch-pan-y select-none"
        onPointerMove={pick}
        onPointerDown={pick}
        role="slider"
        aria-label="Hora da previsão"
        aria-valuemin={0}
        aria-valuemax={heights.length - 1}
        aria-valuenow={index}
        aria-valuetext={`${formatHour(times[index])}: ${formatNumber(heights[index] ?? null)} m`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onChange(Math.min(heights.length - 1, index + 1))
          if (e.key === 'ArrowLeft') onChange(Math.max(0, index - 1))
        }}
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
        <span
          className="pointer-events-none absolute right-0 -translate-y-full pb-0.5 text-[10px] text-white/30"
          style={{ top: `${(oneMeterY / H) * 100}%` }}
        >
          1 m
        </span>
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-white/45">
        {times
          .filter((_, i) => i % 6 === 0)
          .map((t, i) => (
            <span key={t}>{i === 0 ? 'Agora' : `${formatHour(t).slice(0, 2)}h`}</span>
          ))}
      </div>
    </div>
  )
}

function sameTime(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime()
}

function weekday(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
}
