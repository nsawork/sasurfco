import { ChevronRight, MapPin, Search, Star, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { normalize } from '../../lib/normalize'
import { LockedFavoriteButton } from './LockedFavoriteButton'
import { useFavorites } from './useFavorites'
import { useSpots } from './useSpots'

/** Lista de picos. Os favoritos ficam sempre em cima (como na lista do mapa), com a estrela para marcar. */
export function SpotsPage() {
  const state = useSpots()
  const { favorites, canFavorite, needsLogin, toggle } = useFavorites()
  // Lupa no canto do título: abre a busca, e a lista abaixo vai filtrando enquanto a pessoa digita (pico ou cidade).
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const q = normalize(query.trim())

  const spots =
    state.status === 'ready'
      ? state.spots
          .filter((s) => !q || normalize(`${s.name} ${s.region}`).includes(q))
          .sort((a, b) => Number(favorites.has(b.slug)) - Number(favorites.has(a.slug)) || a.name.localeCompare(b.name))
      : []

  return (
    <main className="relative isolate min-h-full">

      <div className="mx-auto max-w-2xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32 lg:pt-12">
        <p className="text-xs font-bold tracking-widest text-swell uppercase">Sá Surf Waves</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Picos</h1>
          <button
            type="button"
            onClick={() => {
              setSearching((open) => !open)
              setQuery('')
            }}
            aria-label={searching ? 'Fechar a busca' : 'Pesquisar picos'}
            aria-expanded={searching}
            className="grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"
          >
            {searching ? <X className="size-5" /> : <Search className="size-5" />}
          </button>
        </div>
        {searching && (
          <label className="mt-3 flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.07] px-3 py-2 focus-within:border-sky-400/60">
            <Search className="size-4 shrink-0 text-white/50" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setSearching(false), setQuery(''))}
              placeholder="Buscar pico ou cidade…"
              className="w-full bg-transparent text-base outline-none placeholder:text-white/50 sm:text-sm"
              aria-label="Buscar pico ou cidade"
            />
          </label>
        )}
        <p className="mt-1 text-sm text-white/65">Toque em um pico para vê-lo no mapa.</p>

        {state.status === 'loading' && <p className="mt-8 text-white/60">Carregando…</p>}
        {state.status === 'error' && <p className="mt-8 text-red-300">Não foi possível carregar os picos. {state.message}</p>}

        {state.status === 'ready' && spots.length === 0 && <p className="mt-6 text-sm text-white/55">Nenhum pico encontrado.</p>}

        {state.status === 'ready' && (
          <ul className="mt-6 space-y-3">
            {spots.map((spot) => {
              const isFavorite = favorites.has(spot.slug)
              return (
                <li key={spot.id} className="relative">
                  <Link
                    to={`/?spot=${encodeURIComponent(spot.slug)}`}
                    className={`flex items-center gap-4 rounded-2xl border bg-abyss/55 p-4 shadow-lg shadow-black/20 transition-colors hover:border-swell/40 hover:bg-ocean/55 ${
                      canFavorite || needsLogin ? 'pr-24' : ''
                    } ${isFavorite ? 'border-amber-300/35' : 'border-white/12'}`}
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-tide/35 text-swell">
                      <MapPin className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{spot.name}</span>
                      <span className="block truncate text-sm text-white/60">
                        {spot.region} · {spot.country}
                      </span>
                    </span>
                    <ChevronRight className="size-5 text-white/50" />
                  </Link>
                  {/* Estrela fora do link: marcar favorito não abre o mapa */}
                  {canFavorite && (
                    <button
                      type="button"
                      onClick={() => toggle(spot.slug)}
                      aria-pressed={isFavorite}
                      aria-label={isFavorite ? `Tirar ${spot.name} dos favoritos` : `Favoritar ${spot.name}`}
                      className="absolute top-1/2 right-12 grid size-10 -translate-y-1/2 place-items-center rounded-full hover:bg-white/10"
                    >
                      <Star className={`size-5 ${isFavorite ? 'fill-amber-300 text-amber-300' : 'text-white/55'}`} />
                    </button>
                  )}
                  {needsLogin && (
                    <LockedFavoriteButton
                      className="absolute top-1/2 right-12 grid size-10 -translate-y-1/2 place-items-center rounded-full hover:bg-white/10"
                      starClassName="size-5"
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </main>
  )
}
