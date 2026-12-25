import { formatNumber, WIND_KINDS } from '../../forecast/forecastFormat'
import type { Session } from '../sessionApi'

/** Vento abaixo disso vira "fraco" (o mesmo limite dos alertas). */
const WEAK_WIND_KMH = 5

/** Tudo o que os layouts do story escrevem, já formatado. null = a sessão não tem esse dado (o layout mostra "—" ou esconde). */
export interface StoryData {
  firstName: string
  lastName: string
  spot: string
  /** Cidade do pico ("Guarujá"). */
  city: string
  /** "23.12.2026" */
  date: string
  /** "qui 23/12" */
  day: string
  /** "7h" ou "7h30" */
  hour: string
  /** "2H15", "45MIN"; null sem duração. */
  duration: string | null
  /** "2h 15min", "45min"; null sem duração. */
  durationLong: string | null
  /** Duração em minutos (o vídeo conta até ela); null sem duração. */
  minutes: number | null
  /** "0,8" (sem o "m"); null sem altura. */
  height: string | null
  /** "9 s" */
  period: string | null
  /** "terral", "cruzado", "maral" ou "fraco" (menos de 5 km/h). */
  wind: string | null
  /** Média dos juízes ("6,77"); null sem nota. */
  score: string | null
  /** Só na imagem de uma conquista. */
  achievement?: AchievementStory
}

/** Um selo pronto para desenhar: estilo (onda com número em cima, ou onda no círculo) e o texto. */
export interface StoryBadge {
  style: 'wave' | 'circle'
  text: string
}

/** O que a imagem de conquista escreve: o selo novo, o nome, e a coleção (os selos já conquistados). */
export interface AchievementStory {
  title: string
  badge: StoryBadge
  collection: StoryBadge[]
  unlocked: number
  total: number
}

/** "Nicolas Sá Peris" → primeiro nome e o resto (o sobrenome vai em azul no layout). */
function splitName(displayName: string) {
  const [first = '', ...rest] = displayName.trim().split(/\s+/)
  return { firstName: first, lastName: rest.join(' ') }
}

/** 135 → "2H15", 120 → "2H", 45 → "45MIN". */
export function formatDuration(minutes: number | null): string | null {
  if (minutes == null || minutes <= 0) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}MIN`
  return m === 0 ? `${h}H` : `${h}H${String(m).padStart(2, '0')}`
}

/** 135 → "2h 15min", 120 → "2h", 45 → "45min". */
export function formatDurationLong(minutes: number | null): string | null {
  if (minutes == null || minutes <= 0) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}min`
  return m === 0 ? `${h}h` : `${h}h ${m}min`
}

export function storyData(session: Session): StoryData {
  const started = new Date(session.startedAtUtc)
  const c = session.conditions
  const height = c?.waveHeightM ?? session.waveHeightM
  const weak = c?.windSpeedKmh != null && c.windSpeedKmh < WEAK_WIND_KMH
  const minutes = started.getMinutes()
  return {
    ...splitName(session.author.displayName),
    spot: session.spot.name,
    city: session.spot.region.split(',')[0].trim(),
    date: started.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '.'),
    day: `${started.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')} ${started.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`,
    hour: minutes === 0 ? `${started.getHours()}h` : `${started.getHours()}h${String(minutes).padStart(2, '0')}`,
    duration: formatDuration(session.durationMinutes),
    durationLong: formatDurationLong(session.durationMinutes),
    minutes: session.durationMinutes,
    height: height == null ? null : formatNumber(height),
    period: c?.wavePeriodS == null ? null : `${formatNumber(c.wavePeriodS, 0)} s`,
    wind: weak ? 'fraco' : c?.windKind ? WIND_KINDS[c.windKind].label : null,
    score: session.scoreAverage == null ? null : session.scoreAverage.toLocaleString('pt-BR', { maximumFractionDigits: 2 }),
  }
}
