const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'L', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO']

/** Graus (de onde vem) → ponto cardeal em português (ex.: 171 → "S"). */
export function cardinal(degrees: number | null): string {
  if (degrees == null) return '—'
  return CARDINALS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16]
}

export function formatNumber(value: number | null, digits = 1): string {
  return value == null ? '—' : value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

const hourFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const dayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Hora no fuso de quem está vendo (ex.: "15:00"). */
export const formatHour = (iso: string) => hourFormat.format(new Date(iso))
export const formatDay = (iso: string) => dayFormat.format(new Date(iso))
