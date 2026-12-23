import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { ForecastHour, SpotForecast, TideExtreme } from '../forecast/forecastApi'
import { formatHour } from '../forecast/forecastFormat'
import { tideAt, type TideState } from '../forecast/tide'
import type { Session } from './sessionApi'

/**
 * Previsão do dia inteiro da sessão (horas de 00h a 23h e marés). Só busca quando `enabled`
 * (no feed: quando o post aparece na tela), e uma vez só por sessão.
 */
export function useSeaDay(sessionId: string, enabled = true): SpotForecast | null {
  const { authRequest } = useAuth()
  const [day, setDay] = useState<{ id: string; data: SpotForecast | null } | null>(null)

  useEffect(() => {
    if (!enabled) return
    authRequest<SpotForecast>(`/api/sessions/${sessionId}/sea-day`).then(
      (data) => setDay({ id: sessionId, data }),
      () => setDay({ id: sessionId, data: null }),
    )
  }, [sessionId, enabled, authRequest])

  return day?.id === sessionId ? day.data : null
}

export interface SeaView {
  /** Condições da hora da sessão (guardadas nela; a rajada vem da previsão). */
  hour: ForecastHour | undefined
  /** Horas do dia (para o gráfico) e a posição da hora da sessão nelas (-1 se não houver). */
  hours: ForecastHour[]
  index: number
  tide: TideState | null
  /** Cheias e secas do dia da sessão. */
  dayTides: TideExtreme[]
  /** Alturas das ondas do dia (para a variação "0,7–0,8 m"). */
  heights: number[]
  /** "qua, 08:00" */
  when: string
}

/** Junta o que a sessão guardou com a previsão do dia, no formato que os cartões do mar usam. */
export function seaView(session: Session, day: SpotForecast | null): SeaView {
  const c = session.conditions
  const started = new Date(session.startedAtUtc)
  const hours = day?.hours ?? []
  const tides = day?.tides ?? []
  const index = hours.findIndex((h) => Math.floor(new Date(h.timeUtc).getTime() / 3_600_000) === Math.floor(started.getTime() / 3_600_000))
  const dayHour = index >= 0 ? hours[index] : undefined

  // A sessão guarda só mar e vento; o clima (quando houver) vem da previsão daquela hora.
  const weather = {
    airTempC: dayHour?.airTempC ?? null,
    apparentTempC: dayHour?.apparentTempC ?? null,
    rainChancePct: dayHour?.rainChancePct ?? null,
    rainMm: dayHour?.rainMm ?? null,
    cloudCoverPct: dayHour?.cloudCoverPct ?? null,
    weatherCode: dayHour?.weatherCode ?? null,
    uvIndex: dayHour?.uvIndex ?? null,
    isDay: dayHour?.isDay ?? null,
    waterTempC: dayHour?.waterTempC ?? null,
    wetsuit: dayHour?.wetsuit ?? null,
  }

  return {
    hour: c ? { ...c, ...weather, timeUtc: session.startedAtUtc, windGustKmh: dayHour?.windGustKmh ?? null } : dayHour,
    hours,
    index,
    tide: tideAt(tides, session.startedAtUtc),
    dayTides: tides.filter((t) => new Date(t.timeUtc).toDateString() === started.toDateString()),
    heights: hours.map((h) => h.waveHeightM).filter((v): v is number => v != null),
    when: `${started.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}, ${formatHour(session.startedAtUtc)}`,
  }
}
