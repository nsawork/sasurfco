/** Ícone e nome do tempo pelo código da OMM (o mesmo que a Open-Meteo usa). À noite, céu limpo vira lua. */
export function weatherLook(code: number | null, isDay: boolean | null): { icon: string; label: string } | null {
  if (code == null) return null
  const night = isDay === false
  if (code === 0) return night ? { icon: '🌙', label: 'Céu limpo' } : { icon: '☀️', label: 'Sol' }
  if (code === 1 || code === 2) return night ? { icon: '☁️', label: 'Poucas nuvens' } : { icon: '⛅', label: 'Parcialmente nublado' }
  if (code === 3) return { icon: '☁️', label: 'Nublado' }
  if (code === 45 || code === 48) return { icon: '🌫️', label: 'Neblina' }
  if (code >= 51 && code <= 57) return { icon: '🌦️', label: 'Garoa' }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { icon: '🌧️', label: 'Chuva' }
  if (code >= 71 && code <= 77) return { icon: '🌨️', label: 'Neve' }
  if (code >= 95) return { icon: '⛈️', label: 'Trovoada' }
  return null
}
