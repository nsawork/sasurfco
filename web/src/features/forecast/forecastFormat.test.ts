import { describe, expect, it } from 'vitest'
import { cardinal, formatHour, formatNumber, niceScale, whenLabel } from './forecastFormat'

describe('formatNumber', () => {
  it('usa vírgula e a quantidade de casas pedida', () => {
    expect(formatNumber(0.9)).toBe('0,9')
    expect(formatNumber(1.25, 2)).toBe('1,25')
    expect(formatNumber(8.2, 0)).toBe('8')
  })

  it('mostra um traço quando não há dado', () => {
    expect(formatNumber(null)).toBe('—')
  })
})

describe('cardinal', () => {
  it('converte graus em ponto cardeal em português', () => {
    expect(cardinal(0)).toBe('N')
    expect(cardinal(90)).toBe('L')
    expect(cardinal(171)).toBe('S')
    expect(cardinal(160)).toBe('SSE')
    expect(cardinal(270)).toBe('O')
  })

  it('aceita ângulos fora de 0–360 e dado vazio', () => {
    expect(cardinal(360)).toBe('N')
    expect(cardinal(-90)).toBe('O')
    expect(cardinal(null)).toBe('—')
  })
})

describe('niceScale', () => {
  it('começa no zero e nunca fica abaixo de 2 m (mar pequeno parece pequeno)', () => {
    expect(niceScale(0.6)).toEqual({ top: 2, ticks: [0, 0.5, 1, 1.5, 2] })
  })

  it('sobe em passos de 1 m para ondas grandes', () => {
    expect(niceScale(3.4).top).toBe(4)
  })
})

describe('"Ondas · horário" (whenLabel)', () => {
  it('a primeira hora é "agora"; as outras mostram dia e hora', () => {
    const iso = '2026-12-19T12:00:00Z' // sábado, 09:00 em Brasília
    expect(whenLabel(iso, 0)).toBe('agora')
    expect(whenLabel(iso, 5)).toBe(`sáb, ${formatHour(iso)}`)
    expect(formatHour(iso)).toBe('09:00')
  })
})
