/** Contas do calendário do resumo (sem React, para dar para testar direto). */

export const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const BRAZIL_OFFSET_MS = 3 * 60 * 60 * 1000
export const DAY_MS = 24 * 60 * 60 * 1000

/** Hoje no horário de Brasília ("2026-12-18"). */
export const todayInBrazil = (nowMs = Date.now()) => new Date(nowMs - BRAZIL_OFFSET_MS).toISOString().slice(0, 10)

export const parseDay = (date: string) => Date.parse(`${date}T00:00:00Z`)

export interface CalendarCell {
  date: string
  count: number
  /** Fora do período (antes do começo ou depois de hoje): o quadradinho fica invisível. */
  inside: boolean
}

/**
 * Quadradinhos do calendário: uma coluna por semana (domingo em cima), um quadrado por dia.
 * Com ano: de 1º de janeiro a 31 de dezembro. Sem ano ("Tudo"): as últimas 53 semanas até hoje.
 * O nome de cada mês fica sobre a semana em que ele começa.
 */
export function calendar(days: { date: string; sessions: number }[], year: number | null, today: string) {
  const counts = new Map(days.map((d) => [d.date, d.sessions]))
  const end = year == null ? parseDay(today) : Date.UTC(year, 11, 31)
  const first = year == null ? end - 364 * DAY_MS : Date.UTC(year, 0, 1)
  const start = first - new Date(first).getUTCDay() * DAY_MS // volta até o domingo

  const cells: CalendarCell[] = []
  for (let t = start; t <= end; t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10)
    cells.push({ date, count: counts.get(date) ?? 0, inside: t >= first && date <= today })
  }
  const weeks = Math.ceil(cells.length / 7)

  // Em "Tudo", os 12 meses depois do primeiro dia mostrado.
  const firstDate = new Date(first)
  const monthLabels = MONTHS.map((_, i) => {
    const t = year == null ? Date.UTC(firstDate.getUTCFullYear(), firstDate.getUTCMonth() + i + 1, 1) : Date.UTC(year, i, 1)
    return { label: MONTHS[new Date(t).getUTCMonth()], week: Math.floor((t - start) / DAY_MS / 7) }
  }).filter((m) => m.week < weeks)

  return { cells, weeks, monthLabels }
}
