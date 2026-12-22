import type { WindKind } from '../forecast/forecastApi'

/** Espelha o SessionDto da API. */
export interface Session {
  id: string
  author: SessionAuthor
  spot: { slug: string; name: string; region: string }
  startedAtUtc: string
  durationMinutes: number | null
  /** Altura que o surfista sentiu. */
  waveHeightM: number | null
  caption: string | null
  visibility: 'public' | 'private'
  createdAtUtc: string
  updatedAtUtc: string | null
  photoUrls: string[]
  /** Condições do mar naquela hora, copiadas da previsão. */
  conditions: SessionConditions | null
  likeCount: number
  commentCount: number
  likedByMe: boolean
  /** Média dos juízes com 2 casas (ex.: 6.77). */
  scoreAverage: number | null
  scoreCount: number
  myScore: number | null
  isMine: boolean
  /** Até 5 comentários mais recentes (o primeiro é o mais novo), para o feed ir trocando. */
  recentComments: { author: SessionAuthor; text: string }[]
  /** Visitante sem conta: foto só borrada, sem legenda nem comentários (a tela mostra o cadeado). */
  isLocked: boolean
}

export interface SessionAuthor {
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface SessionConditions {
  waveHeightM: number | null
  wavePeriodS: number | null
  waveDirectionDeg: number | null
  swellHeightM: number | null
  swellPeriodS: number | null
  swellDirectionDeg: number | null
  windSpeedKmh: number | null
  windDirectionDeg: number | null
  windKind: WindKind | null
  seaLevelM: number | null
  energyJm2: number | null
}

export interface SessionPage {
  items: Session[]
  nextCursor: string | null
}

/** Foto do Cloudinary em tamanho menor (o Cloudinary gera na hora pelo endereço): economiza dados e créditos. */
export function cloudinaryResized(url: string, width: number): string {
  return url.includes('/image/upload/') ? url.replace('/image/upload/', `/image/upload/c_limit,w_${width},q_auto,f_auto/`) : url
}

/** "agora", "há 5 min", "há 2 h", "há 3 d" ou a data. */
export function timeAgo(iso: string): string {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000
  if (seconds < 60) return 'agora'
  if (seconds < 3600) return `há ${Math.floor(seconds / 60)} min`
  if (seconds < 86400) return `há ${Math.floor(seconds / 3600)} h`
  if (seconds < 7 * 86400) return `há ${Math.floor(seconds / 86400)} d`
  return new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}

/** Nota com vírgula e 2 casas (ex.: 6,77). */
export const formatScore = (value: number) => value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
