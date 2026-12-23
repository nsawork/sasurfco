import { useEffect, useState } from 'react'
import { ApiError, apiGet } from '../../lib/api'

/** Espelha o ForecastHourDto da API (horários em UTC, ISO 8601). */
export interface ForecastHour {
  timeUtc: string
  waveHeightM: number | null
  wavePeriodS: number | null
  waveDirectionDeg: number | null
  swellHeightM: number | null
  swellPeriodS: number | null
  swellDirectionDeg: number | null
  windSpeedKmh: number | null
  windDirectionDeg: number | null
  windGustKmh: number | null
  /** Maré estimada: nível do mar (m) em relação ao nível médio, já suavizado pela API. */
  seaLevelM: number | null
  /** Energia das ondas em joules por m² (calculada na API a partir da altura). */
  energyJm2: number | null
  /** Vento em relação à praia (gíria do surf), calculado na API. */
  windKind: WindKind | null
  // Clima da hora (null quando o provedor não tem).
  airTempC: number | null
  apparentTempC: number | null
  /** Chance de chuva (%). */
  rainChancePct: number | null
  rainMm: number | null
  cloudCoverPct: number | null
  /** Código do tempo da OMM (0 = céu limpo, 3 = nublado, 61 = chuva...). */
  weatherCode: number | null
  uvIndex: number | null
  isDay: boolean | null
  /** Temperatura da água do mar (°C), medida por satélite (NASA MUR); null sem medida recente. */
  waterTempC: number | null
  /** Roupa sugerida pela temperatura da água (ex.: "3/2 mm"), calculada na API. */
  wetsuit: string | null
}

export type WindKind = 'terral' | 'cruzado' | 'maral'

/** Uma cheia (isHigh) ou seca estimada. */
export interface TideExtreme {
  timeUtc: string
  heightM: number
  isHigh: boolean
}

export interface SpotForecast {
  slug: string
  name: string
  source: string | null
  fetchedAtUtc: string | null
  isStale: boolean
  hours: ForecastHour[]
  tides: TideExtreme[]
  /** Dia da medida da temperatura da água por satélite (NASA MUR). */
  waterTempMeasuredAtUtc: string | null
}

export interface MapForecast {
  timesUtc: string[]
  spots: {
    slug: string
    waveHeightsM: (number | null)[]
    /** De onde vem a ondulação (graus). */
    swellDirectionsDeg: (number | null)[]
    /** De onde vem o vento (graus). */
    windDirectionsDeg: (number | null)[]
    windSpeedsKmh: (number | null)[]
    /** Terral, cruzado ou maral em cada hora (depende da praia). */
    windKinds: (WindKind | null)[]
  }[]
  source: string | null
  isStale: boolean
}

type Load<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T }

/**
 * Busca um endereço da API e recarrega quando ele muda.
 * O resultado guarda de qual endereço veio: se o endereço mudou e a resposta nova ainda não chegou,
 * a tela vê "carregando" (sem precisar mudar o estado dentro do efeito).
 */
function useApiGet<T>(path: string | null): Load<T> {
  const [result, setResult] = useState<{ path: string; load: Load<T> } | null>(null)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    apiGet<T>(path, controller.signal)
      .then((data) => setResult({ path, load: { status: 'ready', data } }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setResult({ path, load: { status: 'error', message: error instanceof ApiError ? error.message : 'Erro inesperado.' } })
      })
    return () => controller.abort()
  }, [path])

  return result && result.path === path ? result.load : { status: 'loading' }
}

/** Altura das ondas de todos os picos nas próximas horas (mapa e linha do tempo). */
export function useMapForecast(hours = 24) {
  return useApiGet<MapForecast>(`/api/forecast/map?hours=${hours}`)
}

/** Previsão completa de um pico. */
export function useSpotForecast(slug: string | undefined, days = 2) {
  return useApiGet<SpotForecast>(slug ? `/api/spots/${encodeURIComponent(slug)}/forecast?days=${days}` : null)
}
