const DAY_MS = 86_400_000
const RAD = Math.PI / 180
/** Sol 6° abaixo do horizonte (crepúsculo civil): já dá para enxergar a onda sem lanterna. */
const FIRST_LIGHT_ALTITUDE = -6

/**
 * Primeira e última luz do dia solar mais perto de `atMs`, na praia (lat/lon em graus, leste positivo).
 * Conta astronômica do nascer do sol (precisão de ~1 minuto), feita no próprio app: sem API, sem custo.
 * Retorna null onde o sol não chega a -6° (perto dos polos), o que não acontece no Brasil.
 */
export function lightWindow(atMs: number, latitude: number, longitude: number) {
  const jd = atMs / DAY_MS + 2440587.5
  const n = Math.round(jd - 2451545 + longitude / 360)
  const j = n - longitude / 360
  const m = (357.5291 + 0.98560028 * j) % 360
  const c = 1.9148 * Math.sin(m * RAD) + 0.02 * Math.sin(2 * m * RAD) + 0.0003 * Math.sin(3 * m * RAD)
  const lambda = (m + c + 180 + 102.9372) % 360
  const transit = 2451545 + j + 0.0053 * Math.sin(m * RAD) - 0.0069 * Math.sin(2 * lambda * RAD)
  const declination = Math.asin(Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD))
  const cosOmega =
    (Math.sin(FIRST_LIGHT_ALTITUDE * RAD) - Math.sin(latitude * RAD) * Math.sin(declination)) /
    (Math.cos(latitude * RAD) * Math.cos(declination))
  if (cosOmega < -1 || cosOmega > 1) return null
  const omega = Math.acos(cosOmega) / RAD
  const toMs = (julian: number) => (julian - 2440587.5) * DAY_MS
  return { firstLightMs: toMs(transit - omega / 360), lastLightMs: toMs(transit + omega / 360) }
}

/**
 * Luz na hora escolhida: de dia, a janela de luz daquele dia; de noite, quando volta a primeira luz.
 */
export function lightAt(atMs: number, latitude: number, longitude: number) {
  const today = lightWindow(atMs, latitude, longitude)
  if (!today) return null
  if (atMs >= today.firstLightMs && atMs <= today.lastLightMs) return { isDay: true as const, ...today }
  const next = atMs < today.firstLightMs ? today : lightWindow(atMs + DAY_MS, latitude, longitude)
  return next ? { isDay: false as const, nextFirstLightMs: next.firstLightMs } : null
}
