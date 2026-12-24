import type { ForecastHour, TideExtreme } from './forecastApi'
import { formatHour, formatNumber, whenLabel } from './forecastFormat'
import { MiniChart } from './MiniChart'
import { NowConditions } from './NowConditions'
import { tideAt } from './tide'
import { WeatherLine } from './Weather'
import { weatherLook } from './weatherLook'

interface Props {
  /** Horas de hoje (do agora até a meia-noite). */
  todayHours: ForecastHour[]
  /** Próximas 24 h (para o mini-gráfico). */
  next24: ForecastHour[]
  /** Cheias e secas de hoje. */
  todayTides: TideExtreme[]
  allTides: TideExtreme[]
  selected: number
  onSelect(index: number): void
}

/** Cartão grande do "Hoje" na página Ondas, no mesmo formato do cartão do mapa. */
export function TodayCard({ todayHours, next24, todayTides, allTides, selected, onSelect }: Props) {
  // Mostra a hora escolhida enquanto ela estiver nas próximas 24 h; depois disso, volta para "agora".
  const index = selected < next24.length ? selected : 0
  const hour = next24[index]
  const heights = todayHours.map((h) => h.waveHeightM).filter((v): v is number => v != null)

  return (
    <article className="rounded-[26px] border border-sky-400/60 bg-abyss/50 p-4 shadow-[0_0_24px_rgb(14_165_233/0.25)] lg:px-6 lg:py-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-4">
        <div className="lg:w-44 lg:shrink-0">
          <h2 className="text-2xl font-bold tracking-tight">Hoje</h2>
          <p className="font-display text-xl font-semibold text-white/85 tabular-nums">
            {heights.length ? `${formatNumber(Math.min(...heights))}–${formatNumber(Math.max(...heights))}` : '—'}
            <span className="ml-1 text-sm text-white/55">m</span>
          </p>
          {todayTides.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-emerald-100/75">
              <span className="text-emerald-200/60">maré</span>
              {todayTides.map((t) => (
                <span key={t.timeUtc}>
                  {t.isHigh ? '▲' : '▼'} {formatHour(t.timeUtc)}
                </span>
              ))}
            </p>
          )}
        </div>

        <div className="min-w-0">
          <NowConditions
            hour={hour}
            tide={hour ? tideAt(allTides, hour.timeUtc) : null}
            when={whenLabel(hour?.timeUtc, index)}
            whenTone={index === 0 ? 'now' : 'later'}
          />
          {/* Clima da hora escolhida (muda ao arrastar o gráfico) */}
          <WeatherLine hour={hour} />
        </div>

        {next24.length > 1 && (
          <div className="min-w-0 lg:flex-1">
            <p className="mb-1 text-[11px] font-bold tracking-widest text-white/50 uppercase">Próximas 24 h</p>
            <MiniChart
              heights={next24.map((h) => h.waveHeightM)}
              times={next24.map((h) => h.timeUtc)}
              index={index}
              onChange={onSelect}
            />
            {/* Próximos horários de 3 em 3 h: tempo e temperatura. Tocar escolhe a hora. No celular desliza para o lado. */}
            <div className="no-scrollbar -mx-1 mt-2 flex touch-pan-x gap-1.5 overflow-x-auto overflow-y-hidden overscroll-x-contain px-1">
              {next24.map((h, i) => (i % 3 === 0 ? (
                <button
                  key={h.timeUtc}
                  type="button"
                  onClick={() => onSelect(i)}
                  title={weatherLook(h)?.label}
                  className={`flex shrink-0 flex-col items-center rounded-xl px-2.5 py-1 text-xs tabular-nums transition ${
                    i === index ? 'bg-sky-500/25 ring-1 ring-sky-400/60' : 'bg-white/[0.06] hover:bg-white/10'
                  }`}
                >
                  <span className="text-white/55">{i === 0 ? 'agora' : `${formatHour(h.timeUtc).slice(0, 2)}h`}</span>
                  <span className="text-base leading-tight">{weatherLook(h)?.icon ?? '·'}</span>
                  <span className="font-semibold">{h.airTempC != null ? `${formatNumber(h.airTempC, 0)}°` : '—'}</span>
                </button>
              ) : null))}
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
