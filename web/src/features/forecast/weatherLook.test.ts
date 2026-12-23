import { describe, expect, it } from 'vitest'
import { weatherLook } from './weatherLook'

const hour = (weatherCode: number | null, rainChancePct: number | null, isDay = true, rainMm: number | null = 0) =>
  ({ weatherCode, rainChancePct, isDay, rainMm })

describe('weatherLook', () => {
  it('nublado com chance alta de chuva mostra chuva', () => {
    expect(weatherLook(hour(3, 61))?.icon).toBe('🌧️')
    expect(weatherLook(hour(3, 35))?.icon).toBe('🌦️')
    expect(weatherLook(hour(3, 10))?.icon).toBe('☁️')
  })
  it('sol de dia, lua à noite, trovoada sempre vence', () => {
    expect(weatherLook(hour(0, 0))?.icon).toBe('☀️')
    expect(weatherLook(hour(0, 0, false))?.icon).toBe('🌙')
    expect(weatherLook(hour(95, 90))?.icon).toBe('⛈️')
  })
})
