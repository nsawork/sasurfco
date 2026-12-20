import { describe, expect, it } from 'vitest'
import { localDay, timeAgo, whenLabel } from './notificationTime'

// Sábado, 19/12/2026, 15:00 em Brasília (18:00 UTC).
const NOW = Date.parse('2026-12-19T18:00:00Z')
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString()

describe('timeAgo', () => {
  it.each([
    [0, 'agora'],
    [12, '12 min'],
    [59, '59 min'],
    [180, '3 h'],
    [26 * 60, 'ontem'],
    [5 * 24 * 60, '5 d'],
  ])('%i minutos atrás → %s', (minutes, expected) => {
    expect(timeAgo(ago(minutes), NOW)).toBe(expected)
  })

  it('horário "no futuro" (relógio adiantado) vira "agora"', () => {
    expect(timeAgo(ago(-3), NOW)).toBe('agora')
  })
})

describe('localDay', () => {
  it('usa o dia de Brasília: 01:00 UTC ainda é o dia anterior', () => {
    expect(localDay('2026-12-20T01:00:00Z')).toBe('2026-12-19')
    expect(localDay('2026-12-20T03:00:00Z')).toBe('2026-12-20')
  })
})

describe('whenLabel (alerta do mar)', () => {
  it('fala "Hoje", "Amanhã" ou o dia da semana', () => {
    expect(whenLabel('2026-12-19T19:00:00Z', NOW)).toBe('Hoje às 16:00')
    expect(whenLabel('2026-12-20T10:00:00Z', NOW)).toBe('Amanhã às 07:00')
    expect(whenLabel('2026-12-22T12:00:00Z', NOW)).toBe('Terça-feira às 09:00')
  })
})
