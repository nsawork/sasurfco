import { describe, expect, it } from 'vitest'
import type { Session } from '../sessionApi'
import { clampCrop, coverPlacement } from './crop'
import { formatDuration, storyData } from './storyData'

const session = {
  author: { username: 'niicolas.sa', displayName: 'Nicolas Sá Peris', avatarUrl: null },
  spot: { slug: 'sao-pedro', name: 'São Pedro', region: 'Guarujá, SP' },
  startedAtUtc: '2026-12-23T10:00:00Z',
  durationMinutes: 135,
  waveHeightM: 0.6,
  conditions: { waveHeightM: 0.8, wavePeriodS: 9.2, windSpeedKmh: 12, windKind: 'terral' },
  scoreAverage: 6.77,
} as unknown as Session

describe('storyData', () => {
  it('separa o nome, formata tempo, altura, período, vento e nota', () => {
    const d = storyData(session)
    expect(d.firstName).toBe('Nicolas')
    expect(d.lastName).toBe('Sá Peris')
    expect(d.city).toBe('Guarujá')
    expect(d.duration).toBe('2H15')
    expect(d.durationLong).toBe('2h 15min')
    expect(d.height).toBe('0,8') // a do mar naquela hora, não a "sentida"
    expect(d.period).toBe('9 s')
    expect(d.wind).toBe('terral')
    expect(d.score).toBe('6,77')
  })

  it('vento abaixo de 5 km/h vira "fraco" e sem condições usa a altura sentida', () => {
    expect(storyData({ ...session, conditions: { ...session.conditions!, windSpeedKmh: 3 } }).wind).toBe('fraco')
    const noSea = storyData({ ...session, conditions: null, scoreAverage: null })
    expect(noSea.height).toBe('0,6')
    expect(noSea.wind).toBeNull()
    expect(noSea.score).toBeNull()
  })
})

describe('formatDuration', () => {
  it('escreve em horas e minutos', () => {
    expect(formatDuration(135)).toBe('2H15')
    expect(formatDuration(120)).toBe('2H')
    expect(formatDuration(45)).toBe('45MIN')
    expect(formatDuration(null)).toBeNull()
  })
})

describe('ajuste da foto', () => {
  const frame = { x: 0, y: 0, w: 900, h: 1600 }

  it('foto deitada preenche o quadro em pé (corta os lados) e fica centralizada', () => {
    const p = coverPlacement(3000, 2000, frame, { zoom: 1, dx: 0, dy: 0 })
    expect(p.h).toBe(1600)
    expect(p.w).toBe(2400)
    expect(p.x).toBe(-750)
  })

  it('arrastar além da borda para no limite: o quadro nunca fica vazio', () => {
    const c = clampCrop(3000, 2000, 9, 16, { zoom: 1, dx: 5, dy: 5 })
    expect(c.dx).toBeCloseTo(0.8333, 3) // metade da sobra de largura
    expect(c.dy).toBe(0) // altura sem sobra: não mexe
    expect(clampCrop(3000, 2000, 9, 16, { zoom: 9, dx: 0, dy: 0 }).zoom).toBe(3)
  })
})
