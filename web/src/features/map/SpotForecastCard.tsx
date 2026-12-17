import { ChevronRight, Star } from 'lucide-react'
import { Link } from 'react-router'
import type { ForecastHour, MapForecast, TideExtreme } from '../forecast/forecastApi'
import { whenLabel } from '../forecast/forecastFormat'
import { MiniChart } from '../forecast/MiniChart'
import { NowConditions } from '../forecast/NowConditions'
import { tideAt } from '../forecast/tide'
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
          <NowConditions hour={hour} tide={tide} when={whenLabel(selectedTime, hourIndex)} />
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

function sameTime(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime()
}
