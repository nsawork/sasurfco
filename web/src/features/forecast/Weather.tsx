import type { ForecastHour } from './forecastApi'
import { formatNumber } from './forecastFormat'
import { weatherLook } from './weatherLook'

const chip = 'rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-xs font-bold whitespace-nowrap tabular-nums'

/**
 * Clima da hora escolhida em Ondas: etiquetas com tempo e temperatura, chuva, UV, água e a roupa sugerida
 * (em azul claro, só texto). Muda junto com a hora ao arrastar o gráfico.
 */
export function WeatherChips({ hour }: { hour: ForecastHour }) {
  const look = weatherLook(hour)
  if (look == null && hour.airTempC == null && hour.waterTempC == null) return null

  return (
    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Clima">
      {(look || hour.airTempC != null) && (
        <span className={chip} title={look?.label}>
          {look?.icon} {hour.airTempC != null ? `${formatNumber(hour.airTempC, 0)}°` : look?.label}
        </span>
      )}
      {hour.rainChancePct != null && <span className={chip}>🌧 {formatNumber(hour.rainChancePct, 0)}%</span>}
      {hour.uvIndex != null && hour.isDay !== false && <span className={chip}>☀️ UV {formatNumber(hour.uvIndex, 0)}</span>}
      {hour.waterTempC != null && (
        <span className={chip} title="Temperatura da água medida por satélite (NASA MUR), um valor por dia">
          🌊 água {formatNumber(hour.waterTempC, 0)}°
        </span>
      )}
      {hour.wetsuit && (
        <span className="rounded-full border border-sky-300/60 bg-sky-300/15 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-sky-100 shadow-[0_0_10px_rgb(125_211_252/0.25)]">
          Roupa: {hour.wetsuit}
        </span>
      )}
    </div>
  )
}

/** Clima numa linha pequena (cartão do mapa): tempo e temperatura, chuva e água. */
export function WeatherLine({ hour }: { hour: ForecastHour | undefined }) {
  if (!hour) return null
  const look = weatherLook(hour)
  const parts = [
    look || hour.airTempC != null ? `${look?.icon ?? ''} ${hour.airTempC != null ? `${formatNumber(hour.airTempC, 0)}°` : look!.label}`.trim() : null,
    hour.rainChancePct != null ? `🌧 ${formatNumber(hour.rainChancePct, 0)}%` : null,
    hour.waterTempC != null ? `🌊 água ${formatNumber(hour.waterTempC, 0)}°` : null,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return <p className="mt-1.5 text-xs font-semibold text-white/75 tabular-nums lg:mt-2">{parts.join(' · ')}</p>
}
