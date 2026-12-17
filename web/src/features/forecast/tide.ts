import type { TideExtreme } from './forecastApi'

const HALF_CYCLE_MS = 6.2 * 3_600_000

export interface TideState {
  rising: boolean
  /** Próxima cheia ou seca depois do horário pedido. */
  next: TideExtreme
  /** Ângulo do ponteiro do relógio: 0° = cheia (topo), 180° = seca (embaixo). */
  angle: number
  hoursToNext: number
}

/**
 * Em que ponto do ciclo da maré estamos num horário: entre a última cheia/seca e a próxima.
 * null quando não há cheias e secas suficientes (ex.: o provedor não mandou maré).
 */
export function tideAt(tides: TideExtreme[], iso: string): TideState | null {
  const t = new Date(iso).getTime()
  const nextIndex = tides.findIndex((e) => new Date(e.timeUtc).getTime() > t)
  if (nextIndex < 0) return null

  const next = tides[nextIndex]
  const end = new Date(next.timeUtc).getTime()
  // Sem a cheia/seca anterior, supõe meio ciclo de maré (~6,2 h) antes da próxima.
  const start = nextIndex > 0 ? new Date(tides[nextIndex - 1].timeUtc).getTime() : end - HALF_CYCLE_MS
  const progress = Math.min(1, Math.max(0, (t - start) / (end - start)))
  const rising = next.isHigh

  return {
    rising,
    next,
    // Secando: da cheia (0°) até a seca (180°). Enchendo: da seca (180°) de volta à cheia (360°).
    angle: rising ? 180 + progress * 180 : progress * 180,
    hoursToNext: (end - t) / 3_600_000,
  }
}
