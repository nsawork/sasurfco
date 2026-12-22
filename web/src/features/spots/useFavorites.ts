import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { Spot } from './useSpots'

/**
 * Picos favoritos de quem está logado. Sem login, a lista fica vazia, `canFavorite` é false e `needsLogin` é true
 * (as telas mostram a estrela com cadeado, que leva ao login).
 * A troca é otimista: a estrela muda na hora e volta atrás se a API recusar.
 */
export function useFavorites() {
  const { state, authRequest } = useAuth()
  const loggedIn = state.status === 'authenticated'
  const [slugs, setSlugs] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!loggedIn) return
    const controller = new AbortController()
    authRequest<Spot[]>('/api/me/favorites', { signal: controller.signal })
      .then((spots) => setSlugs(new Set(spots.map((s) => s.slug))))
      .catch(() => {
        // Sem favoritos carregados, o app continua funcionando normalmente.
      })
    return () => controller.abort()
  }, [loggedIn, authRequest])

  const toggle = useCallback(
    async (slug: string) => {
      const wasFavorite = slugs.has(slug)
      const update = (add: boolean) =>
        setSlugs((current) => {
          const next = new Set(current)
          if (add) next.add(slug)
          else next.delete(slug)
          return next
        })

      update(!wasFavorite)
      try {
        await authRequest(`/api/me/favorites/${encodeURIComponent(slug)}`, { method: wasFavorite ? 'DELETE' : 'PUT' })
      } catch {
        update(wasFavorite)
      }
    },
    [slugs, authRequest],
  )

  // needsLogin: só para quem com certeza não entrou (enquanto confere o login, nem estrela nem cadeado piscam).
  return { favorites: loggedIn ? slugs : new Set<string>(), canFavorite: loggedIn, needsLogin: state.status === 'anonymous', toggle }
}
