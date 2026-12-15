import { ChevronRight, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { useSpots } from './useSpots'

export function SpotsPage() {
  const state = useSpots()

  return (
    <main className="mx-auto min-h-full max-w-2xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32">
      <p className="text-xs font-bold tracking-widest text-swell uppercase">SurfCompany</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Picos</h1>
      <p className="mt-1 text-sm text-white/60">Toque em um pico para vê-lo no mapa.</p>

      {state.status === 'loading' && <p className="mt-8 text-white/60">Carregando…</p>}
      {state.status === 'error' && <p className="mt-8 text-red-300">Não foi possível carregar os picos. {state.message}</p>}

      {state.status === 'ready' && (
        <ul className="mt-6 space-y-3">
          {state.spots.map((spot) => (
            <li key={spot.id}>
              <Link
                to={`/?spot=${encodeURIComponent(spot.slug)}`}
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-deep/70 p-4 transition-colors hover:border-swell/40 hover:bg-ocean/60"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-tide/30 text-swell">
                  <MapPin className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{spot.name}</span>
                  <span className="block truncate text-sm text-white/55">
                    {spot.region} · {spot.country}
                  </span>
                </span>
                <ChevronRight className="size-5 text-white/40" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
