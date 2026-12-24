/** Período do resumo: um mês, um ano ou tudo. */
export type Period = { kind: 'month'; year: number; month: number } | { kind: 'year'; year: number } | { kind: 'all' }

const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "dezembro de 2026", "2026" ou "desde o começo". */
export function periodLabel(p: Period) {
  return p.kind === 'month' ? `${MONTH_NAMES[p.month - 1]} de ${p.year}` : p.kind === 'year' ? String(p.year) : 'desde o começo'
}

export const monthName = (month: number) => MONTH_NAMES[month - 1]

/** Começo e fim do período em UTC (meia-noite de Brasília = 3h UTC); tudo = sem limite. */
export function periodRange(p: Period): { from: Date; to: Date } | null {
  if (p.kind === 'all') return null
  const from = new Date(Date.UTC(p.year, p.kind === 'month' ? p.month - 1 : 0, 1, 3))
  const to = new Date(Date.UTC(p.kind === 'month' ? p.year : p.year + 1, p.kind === 'month' ? p.month : 0, 1, 3))
  return { from, to }
}

/** "?periodo=mes-2026-12", "ano-2026" ou "tudo" → período. */
export function parsePeriod(value: string | null): Period {
  const [kind, year, month] = (value ?? 'tudo').split('-')
  if (kind === 'mes' && year && month) return { kind: 'month', year: Number(year), month: Number(month) }
  if (kind === 'ano' && year) return { kind: 'year', year: Number(year) }
  return { kind: 'all' }
}
