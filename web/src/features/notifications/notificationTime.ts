import { formatHour } from '../forecast/forecastFormat'

/** Horários dos avisos (sem React, para dar para testar direto). "now" pode ser passado nos testes. */

const BRAZIL_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })

/** Dia no horário de Brasília ("2026-12-19"). */
export const localDay = (iso: string | number) => new Date(new Date(iso).getTime() - BRAZIL_OFFSET_MS).toISOString().slice(0, 10)

/** "Amanhã às 07:00", "Hoje às 16:00" ou "Sábado às 09:00". */
export function whenLabel(iso: string, now = Date.now()) {
  const day = localDay(iso)
  const prefix = day === localDay(now) ? 'Hoje' : day === localDay(now + DAY_MS) ? 'Amanhã' : capitalize(weekday.format(new Date(iso)))
  return `${prefix} às ${formatHour(iso)}`
}

/** "agora", "12 min", "3 h", "ontem", "5 d". */
export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.round(hours / 24)
  return days === 1 ? 'ontem' : `${days} d`
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
