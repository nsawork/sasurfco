import { useEffect, useState } from 'react'
import { apiGet } from '../../lib/api'

/** Espelha o SpotDto da API (.NET). */
export interface Spot {
  id: string
  name: string
  slug: string
  region: string
  country: string
  latitude: number
  longitude: number
  description: string | null
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; spots: Spot[] }

export function useSpots(): State {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    apiGet<Spot[]>('/api/spots', controller.signal)
      .then((spots) => setState({ status: 'ready', spots }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Erro inesperado.' })
      })
    return () => controller.abort()
  }, [])

  return state
}
