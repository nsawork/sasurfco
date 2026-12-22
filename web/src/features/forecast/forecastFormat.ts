import type { WindKind } from './forecastApi'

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

/**
 * Régua em metros para os gráficos de onda: começa SEMPRE no zero (a mesma altura fica sempre
 * na mesma linha) e o topo arredonda para cima em passos de 0,5 m (1 m para ondas grandes), nunca menos de 2 m
 * (assim mar pequeno parece pequeno, em vez de a onda "encher" o gráfico).
 */
export function niceScale(maxHeight: number) {
  const step = maxHeight > 3 ? 1 : 0.5
  const top = Math.max(2, Math.ceil((maxHeight + 0.05) / step) * step)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  return { top, ticks }
}

/** Hora no fuso de quem está vendo (ex.: "15:00"). */
export const formatHour = (iso: string) => hourFormat.format(new Date(iso))
export const formatDay = (iso: string) => dayFormat.format(new Date(iso))

/** Texto da hora escolhida: "agora" na primeira hora; depois "qui, 14:00". */
export function whenLabel(iso: string | undefined, index: number) {
  if (!iso || index === 0) return 'agora'
  return `${new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}, ${formatHour(iso)}`
}

/** Quanto falta para a hora escolhida: "daqui a 5 h", "daqui a 1 dia e 3 h", "daqui a 2 dias". */
export function untilLabel(iso: string, now: Date = new Date()) {
  const hours = Math.max(0, Math.round((new Date(iso).getTime() - now.getTime()) / 3_600_000))
  if (hours < 24) return `daqui a ${hours} h`
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  const dayText = days === 1 ? '1 dia' : `${days} dias`
  return rest === 0 ? `daqui a ${dayText}` : `daqui a ${dayText} e ${rest} h`
}

/** Gíria do surf para o vento em relação à praia: nome, cor e explicação curta. */
export const WIND_KINDS: Record<WindKind, { label: string; className: string; hint: string }> = {
  terral: { label: 'terral', className: 'text-emerald-300', hint: 'Terral: vem da terra e sopra para o mar, contra a onda. Segura a onda e deixa ela lisa (o melhor).' },
  cruzado: { label: 'cruzado', className: 'text-sky-300', hint: 'Cruzado: sopra de lado, ao longo da praia. Deixa a onda um pouco mexida.' },
  maral: { label: 'maral', className: 'text-rose-300', hint: 'Maral: vem do mar, no mesmo sentido das ondas. Bagunça a onda.' },
}
