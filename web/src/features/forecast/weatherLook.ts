import type { ForecastHour } from './forecastApi'

/**
 * Ícone e nome do tempo de uma hora. Parte do código da OMM (o mesmo que a Open-Meteo usa), mas leva em conta a
 * chance de chuva: o modelo às vezes diz só "nublado" com 60% de chuva, e o surfista quer saber se vai chover.
 * À noite, céu limpo vira lua.
 */
export function weatherLook(
  hour: Pick<ForecastHour, 'weatherCode' | 'isDay' | 'rainChancePct' | 'rainMm'>,
): { icon: string; label: string } | null {
  const { weatherCode: code, isDay, rainChancePct: chance, rainMm } = hour
  if (code == null && chance == null) return null
  const night = isDay === false

  if (code != null && code >= 95) return { icon: '⛈️', label: 'Trovoada' }
  if (code != null && code >= 71 && code <= 77) return { icon: '🌨️', label: 'Neve' }
  if ((chance ?? 0) >= 50 || (rainMm ?? 0) >= 0.5) return { icon: '🌧️', label: 'Chuva provável' }
  if (code != null && ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))) return { icon: '🌧️', label: 'Chuva' }
  if ((chance ?? 0) >= 30) return { icon: '🌦️', label: 'Pode chover' }
  if (code != null && code >= 51 && code <= 57) return { icon: '🌦️', label: 'Garoa' }
  if (code === 45 || code === 48) return { icon: '🌫️', label: 'Neblina' }
  if (code === 0) return night ? { icon: '🌙', label: 'Céu limpo' } : { icon: '☀️', label: 'Sol' }
  if (code === 1 || code === 2) return night ? { icon: '☁️', label: 'Poucas nuvens' } : { icon: '⛅', label: 'Parcialmente nublado' }
  if (code === 3) return { icon: '☁️', label: 'Nublado' }
  return null
}
