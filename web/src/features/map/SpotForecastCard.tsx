import { ChevronRight, Star, Waves, Wind } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { DirectionArrow, ForecastCredit } from '../forecast/ForecastBits'
import { cardinal, formatHour, formatNumber } from '../forecast/forecastFormat'
import type { ForecastHour, MapForecast } from '../forecast/forecastApi'
import type { Spot } from '../spots/useSpots'

interface Props {
  spot: Spot
  /** Previsão de todos os picos (para a linha do tempo); null enquanto carrega ou se falhar. */
  mapForecast: MapForecast | null
  /** Previsão detalhada do pico escolhido. */
  hours: ForecastHour[] | null
  forecastError: string | null
  hourIndex: number
  onHourChange(index: number): void
  isFavorite: boolean
  canFavorite: boolean
  onToggleFavorite(): void
  credits: string
}

/** Cartão do pico no mapa: previsão da hora escolhida e a linha do tempo das próximas horas. */
export function SpotForecastCard(props: Props) {
  const { spot, mapForecast, hours, forecastError, hourIndex, onHourChange } = props
  const times = mapForecast?.timesUtc ?? []
  const heights = mapForecast?.spots.find((s) => s.slug === spot.slug)?.waveHeightsM ?? []
  const selectedTime = times[hourIndex]
  const hour = selectedTime ? hours?.find((h) => sameTime(h.timeUtc, selectedTime)) : undefined

  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">{spot.name}</h1>
          <p className="text-sm text-white/60">
            {spot.region} · {spot.country}
          </p>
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

      {/* Previsão da hora escolhida */}
      {forecastError ? (
        <p className="mt-4 rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/70">{forecastError}</p>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Metric
            label="Ondas"
            icon={<Waves className="size-3.5" />}
            value={hour ? `${formatNumber(hour.waveHeightM)} m` : '…'}
            detail={hour ? `${formatNumber(hour.wavePeriodS, 0)} s · ${cardinal(hour.waveDirectionDeg)}` : ''}
            degrees={hour?.waveDirectionDeg ?? null}
          />
          <Metric
            label="Swell"
            icon={<Waves className="size-3.5" />}
            value={hour ? `${formatNumber(hour.swellHeightM)} m` : '…'}
            detail={hour ? `${formatNumber(hour.swellPeriodS, 0)} s · ${cardinal(hour.swellDirectionDeg)}` : ''}
            degrees={hour?.swellDirectionDeg ?? null}
          />
          <Metric
            label="Vento"
            icon={<Wind className="size-3.5" />}
            value={hour ? `${formatNumber(hour.windSpeedKmh, 0)} km/h` : '…'}
            detail={hour ? `${cardinal(hour.windDirectionDeg)} · raj. ${formatNumber(hour.windGustKmh, 0)}` : ''}
            degrees={hour?.windDirectionDeg ?? null}
          />
        </div>
      )}

      {/* Linha do tempo: toque numa hora para ver a previsão dela no cartão e nos marcadores do mapa */}
      {times.length > 0 && <Timeline times={times} heights={heights} index={hourIndex} onChange={onHourChange} />}

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {mapForecast?.isStale && <p className="mb-1 text-[11px] text-amber-200/80">Previsão pode estar desatualizada.</p>}
          <p className="text-[10px] leading-snug text-white/30">{props.credits}</p>
          <ForecastCredit source={mapForecast?.source ?? null} />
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

function Metric({ label, icon, value, detail, degrees }: { label: string; icon: ReactNode; value: string; detail: string; degrees: number | null }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] px-3 py-2.5">
      <p className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-white/55 uppercase">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-lg leading-tight font-bold whitespace-nowrap">{value}</p>
      <p className="mt-0.5 flex items-center gap-1 text-xs text-white/60">
        <DirectionArrow degrees={degrees} className="size-3.5 text-swell" />
        <span className="truncate">{detail}</span>
      </p>
    </div>
  )
}

function Timeline({ times, heights, index, onChange }: { times: string[]; heights: (number | null)[]; index: number; onChange(i: number): void }) {
  const selectedRef = useRef<HTMLButtonElement>(null)

  // Mantém a hora escolhida visível quando a linha do tempo rola.
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [index])

  return (
    <div className="no-scrollbar -mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1" role="listbox" aria-label="Hora da previsão">
      {times.map((time, i) => (
        <button
          key={time}
          ref={i === index ? selectedRef : undefined}
          type="button"
          role="option"
          aria-selected={i === index}
          onClick={() => onChange(i)}
          className={`flex w-14 shrink-0 flex-col items-center rounded-xl py-1.5 transition ${
            i === index ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/30' : 'text-white/60 hover:bg-white/10'
          }`}
        >
          <span className="text-[11px] font-semibold">{i === 0 ? 'Agora' : formatHour(time).slice(0, 2) + 'h'}</span>
          <span className="text-sm font-bold">{formatNumber(heights[i] ?? null)}</span>
        </button>
      ))}
    </div>
  )
}

function sameTime(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime()
}
