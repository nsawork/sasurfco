import { ChevronRight, MapPin, Star } from 'lucide-react'
import { Link } from 'react-router'
import { LockedFavoriteButton } from './LockedFavoriteButton'
import { useFavorites } from './useFavorites'
import { useSpots } from './useSpots'

/** Lista de picos. Os favoritos ficam sempre em cima (como na lista do mapa), com a estrela para marcar. */
export function SpotsPage() {
  const state = useSpots()
  const { favorites, canFavorite, needsLogin, toggle } = useFavorites()

  const spots =
    state.status === 'ready'
      ? [...state.spots].sort((a, b) => Number(favorites.has(b.slug)) - Number(favorites.has(a.slug)) || a.name.localeCompare(b.name))
      : []

  return (
    <main className="relative isolate min-h-full">

      <div className="mx-auto max-w-2xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32 lg:pt-12">
        <p className="text-xs font-bold tracking-widest text-swell uppercase">SaSurf Waves</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Picos</h1>
        <p className="mt-1 text-sm text-white/65">Toque em um pico para vê-lo no mapa.</p>

        {state.status === 'loading' && <p className="mt-8 text-white/60">Carregando…</p>}
        {state.status === 'error' && <p className="mt-8 text-red-300">Não foi possível carregar os picos. {state.message}</p>}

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
