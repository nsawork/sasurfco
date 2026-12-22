import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SHOW_AFTER_MS, WakeUpScreen } from './WakeUpScreen'

/** fetch que só responde quando o teste chamar answer(). */
function slowFetch() {
  let answer: (ok: boolean) => void = () => {}
  const fetchMock = vi.fn(() => new Promise<Response>((resolve) => {
    answer = (ok) => resolve(new Response('pong', { status: ok ? 200 : 503 }))
  }))
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, answer: (ok = true) => answer(ok) }
}

describe('WakeUpScreen', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('API rápida: a tela nunca aparece', async () => {
    const api = slowFetch()
    render(<WakeUpScreen />)

    await act(async () => api.answer())
    await act(async () => vi.advanceTimersByTime(SHOW_AFTER_MS + 500))

    expect(screen.queryByText('Acordando o servidor…')).toBeNull()
    expect(api.fetchMock).toHaveBeenCalledWith('/ping', { cache: 'no-store' })
  })

  it('API dormindo: mostra a tela depois de 2 s e some quando a API responde', async () => {
    const api = slowFetch()
    render(<WakeUpScreen />)

    await act(async () => vi.advanceTimersByTime(SHOW_AFTER_MS - 100))
    expect(screen.queryByText('Acordando o servidor…')).toBeNull()

    await act(async () => vi.advanceTimersByTime(200))
    expect(screen.getByText('Acordando o servidor…')).toBeTruthy()
    expect(screen.getByText('Swell')).toBeTruthy()

    await act(async () => vi.advanceTimersByTime(4000))
    expect(screen.getByText('Vento terral')).toBeTruthy()

    await act(async () => api.answer())
    expect(screen.queryByText('Acordando o servidor…')).toBeNull()
  })

  it('API respondendo erro: tenta de novo até dar certo', async () => {
    const api = slowFetch()
    render(<WakeUpScreen />)

    await act(async () => api.answer(false))
    await act(async () => vi.advanceTimersByTime(3000))
    expect(api.fetchMock).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Acordando o servidor…')).toBeTruthy()

    await act(async () => api.answer())
    expect(screen.queryByText('Acordando o servidor…')).toBeNull()
  })
})
