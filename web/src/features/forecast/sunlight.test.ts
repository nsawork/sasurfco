import { describe, expect, it } from 'vitest'
import { lightAt, lightWindow } from './sunlight'

// Maresias, perto do verão: primeira luz ~4:55 e última luz ~19:20 (horário de Brasília = UTC-3).
const LAT = -23.79
const LON = -45.56
const at = (iso: string) => Date.parse(iso)
const minutesUtc = (ms: number) => new Date(ms).getUTCHours() * 60 + new Date(ms).getUTCMinutes()

describe('lightWindow', () => {
  it('calcula a primeira e a última luz do dia na praia', () => {
    const w = lightWindow(at('2026-12-23T15:00:00Z'), LAT, LON)!
    expect(minutesUtc(w.firstLightMs)).toBeGreaterThanOrEqual(7 * 60 + 45)
    expect(minutesUtc(w.firstLightMs)).toBeLessThanOrEqual(8 * 60 + 10)
    expect(minutesUtc(w.lastLightMs)).toBeGreaterThanOrEqual(22 * 60 + 5)
    expect(minutesUtc(w.lastLightMs)).toBeLessThanOrEqual(22 * 60 + 30)
  })
})

describe('lightAt', () => {
  it('de dia devolve a janela de luz do dia', () => {
    expect(lightAt(at('2026-12-23T15:00:00Z'), LAT, LON)?.isDay).toBe(true)
  })

  it('de noite, depois do pôr do sol, aponta a primeira luz do dia seguinte', () => {
    const night = lightAt(at('2026-12-24T01:00:00Z'), LAT, LON) // 22:00 em Brasília
    expect(night?.isDay).toBe(false)
    if (night && !night.isDay) expect(new Date(night.nextFirstLightMs).toISOString().slice(0, 10)).toBe('2026-12-24')
  })

  it('de madrugada, aponta a primeira luz do mesmo dia', () => {
    const night = lightAt(at('2026-12-24T06:00:00Z'), LAT, LON) // 3:00 em Brasília
    expect(night?.isDay).toBe(false)
    if (night && !night.isDay) {
      expect(night.nextFirstLightMs).toBeGreaterThan(at('2026-12-24T06:00:00Z'))
      expect(night.nextFirstLightMs - at('2026-12-24T06:00:00Z')).toBeLessThan(3 * 3600_000)
    }
  })
})
