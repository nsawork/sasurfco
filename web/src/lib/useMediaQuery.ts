import { useSyncExternalStore } from 'react'

/** true enquanto a tela bate com a media query (ex.: '(max-width: 639px)'), e atualiza ao girar/redimensionar. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}
