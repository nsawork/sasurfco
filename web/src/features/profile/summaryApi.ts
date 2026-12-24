import type { Achievement } from '../achievements/achievements'
import type { WindKind } from '../forecast/forecastApi'

/** Espelha o SurfSummaryDto da API: resumo do surfista em um ano (ou desde sempre, year = null). */
export interface SurfSummary {
  year: number | null
  /** Anos com sessão, do mais novo para o mais antigo (para o seletor). */
  years: number[]
  sessions: number
  hours: number
  spots: number
  scoreAverage: number | null
  scoreCount: number
  /** Dias com sessão ("2026-12-18", horário de Brasília). */
  days: { date: string; sessions: number }[]
  topSpots: { slug: string; name: string; sessions: number; hours: number }[]
  idealSea: IdealSea | null
  records: {
    biggestWave: SummaryRecord | null
    longestSession: SummaryRecord | null
    mostEnergy: SummaryRecord | null
    bestScore: SummaryRecord | null
  }
  months: { year: number; month: number; sessions: number }[]
  /** Conquistas (de sempre, não só do ano escolhido). */
  achievements?: Achievement[]
  /** Só vem para o próprio surfista. */
  nextGoodDay: { spotSlug: string; spotName: string; timeUtc: string; waveHeightM: number; windKind: WindKind | null } | null
}

export interface IdealSea {
  heightFromM: number
  heightToM: number
  terralPercent: number
  cruzadoPercent: number
  maralPercent: number
  periodS: number | null
  basedOnSessions: number
}

export interface SummaryRecord {
  sessionId: string
  value: number
  spotName: string
  startedAtUtc: string
}
