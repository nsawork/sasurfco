import { describe, expect, it } from 'vitest'
import { calendar, todayInBrazil } from './summaryCalendar'

describe('calendar (dias surfados no resumo)', () => {
  it('num ano: começa no domingo da primeira semana e marca os dias com sessão', () => {
    const { cells, weeks, monthLabels } = calendar([{ date: '2026-03-10', sessions: 2 }], 2026, '2026-12-19')

    // 1º/jan/2026 é quinta: o calendário começa no domingo, 28/12/2025 (fora do ano, invisível).
    expect(cells[0]).toEqual({ date: '2025-12-28', count: 0, inside: false })
    expect(cells[4]).toEqual({ date: '2026-01-01', count: 0, inside: true })
    expect(cells.find((c) => c.date === '2026-03-10')).toMatchObject({ count: 2, inside: true })
    expect(cells.length % 7 === 0 || cells.at(-1)!.date === '2026-12-31').toBe(true)
    expect(weeks).toBe(53)
    expect(monthLabels.map((m) => m.label)).toEqual(['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'])
  })

  it('os dias depois de hoje ficam invisíveis', () => {
    const { cells } = calendar([], 2026, '2026-12-19')
    expect(cells.find((c) => c.date === '2026-12-19')!.inside).toBe(true)
    expect(cells.find((c) => c.date === '2026-12-20')!.inside).toBe(false)
  })

  it('em "Tudo": as últimas 53 semanas até hoje', () => {
    const { cells } = calendar([{ date: '2026-12-18', sessions: 1 }], null, '2026-12-19')
    expect(cells.at(-1)!.date).toBe('2026-12-19')
    expect(cells.find((c) => c.date === '2026-12-18')!.count).toBe(1)
    expect(cells.find((c) => c.date === '2025-12-20')!.inside).toBe(true) // 364 dias antes
    expect(cells.find((c) => c.date === '2025-12-19')?.inside ?? false).toBe(false)
  })
})

describe('todayInBrazil', () => {
  it('às 22h de Brasília (01h UTC do dia seguinte) ainda é hoje', () => {
    expect(todayInBrazil(Date.parse('2026-12-20T01:00:00Z'))).toBe('2026-12-19')
  })
})
