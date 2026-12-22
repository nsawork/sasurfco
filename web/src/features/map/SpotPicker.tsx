import { Search, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { WindKind } from '../forecast/forecastApi'
import { WIND_KINDS, formatNumber } from '../forecast/forecastFormat'
import { LockedFavoriteButton } from '../spots/LockedFavoriteButton'
import type { Spot } from '../spots/useSpots'

export interface SpotNow {
  heightM: number | null
  windKind: WindKind | null
}

interface Props {
  spots: Spot[]
  selectedSlug: string | null
  /** Ondas e vento de cada pico na hora mostrada no mapa (por slug). */
  now: Map<string, SpotNow>
  favorites: Set<string>
  canFavorite: boolean
  needsLogin: boolean
  onToggleFavorite(slug: string): void
  onSelect(slug: string): void
  onClose(): void
}

/** "São Sebastião, SP" → { city: "São Sebastião", uf: "SP" }. */
function splitRegion(region: string) {
  const [city, uf = ''] = region.split(',').map((s) => s.trim())
  return { city, uf }
}

/** Sem acento e minúsculo: "Itaúna" e "itauna" viram a mesma coisa na busca. */
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Lista de picos do mapa: busca, abas por estado e um cartãozinho por pico (★ favorito, altura e vento).
 * Os favoritos ficam sempre em cima.
 */
export function SpotPicker({ spots, selectedSlug, now, favorites, canFavorite, needsLogin, onToggleFavorite, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [uf, setUf] = useState<string | null>(null)

  const states = useMemo(() => [...new Set(spots.map((s) => splitRegion(s.region).uf).filter(Boolean))].sort(), [spots])

  const list = useMemo(() => {
    const q = normalize(query.trim())
    return spots
      .filter((s) => (!uf || splitRegion(s.region).uf === uf) && (!q || normalize(`${s.name} ${s.region}`).includes(q)))
      .sort((a, b) => Number(favorites.has(b.slug)) - Number(favorites.has(a.slug)) || a.name.localeCompare(b.name))
  }, [spots, query, uf, favorites])

  const tab = (label: string, value: string | null) => (
    <button
      key={label}
      type="button"
      onClick={() => setUf(value)}
      className={`rounded-full px-3 py-1 text-xs font-bold transition ${uf === value ? 'bg-sky-500 text-white' : 'bg-white/10 text-white/80 hover:bg-white/15'}`}
    >
      {label}
    </button>
  )

  return (
    <div
      className="glass absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl p-3 shadow-2xl"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <label className="flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.07] px-3 py-2 focus-within:border-sky-400/60">
        <Search className="size-4 shrink-0 text-white/50" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar pico ou cidade…"
          className="w-full bg-transparent text-base outline-none placeholder:text-white/50 sm:text-sm"
          aria-label="Buscar pico ou cidade"
        />
      </label>

      <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto">
        {tab('Todos', null)}
        {states.map((s) => tab(s, s))}
      </div>

      <div className="no-scrollbar mt-2 max-h-[55vh] space-y-1.5 overflow-y-auto">
        {list.length === 0 && <p className="px-1 py-3 text-sm text-white/55">Nenhum pico encontrado.</p>}
        {list.map((spot) => {
          const info = now.get(spot.slug)
          const isFavorite = favorites.has(spot.slug)
          const isSelected = spot.slug === selectedSlug
          const kind = info?.windKind ? WIND_KINDS[info.windKind] : null
          return (
            <div
              key={spot.id}
              className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition ${
                isSelected ? 'border-sky-400/60 bg-sky-500/20' : 'border-transparent bg-white/[0.05] hover:bg-white/10'
              }`}
            >
              {canFavorite ? (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(spot.slug)}
                  aria-pressed={isFavorite}
                  aria-label={isFavorite ? `Tirar ${spot.name} dos favoritos` : `Favoritar ${spot.name}`}
                  className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-white/10"
                >
                  <Star className={`size-4 ${isFavorite ? 'fill-amber-300 text-amber-300' : 'text-white/50'}`} />
                </button>
              ) : needsLogin ? (
                <LockedFavoriteButton className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-white/10" starClassName="size-4" />
              ) : (
                <span className="w-1" />
              )}
              <button type="button" onClick={() => onSelect(spot.slug)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${isSelected ? 'text-sky-200' : ''}`}>{spot.name}</span>
                  <span className="block truncate text-xs text-white/55">{spot.region}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-[17px] leading-tight font-semibold tabular-nums">
                    {info?.heightM == null ? '—' : `${formatNumber(info.heightM)} m`}
                  </span>
                  {kind && <span className={`block text-[11px] font-bold ${kind.className}`}>{kind.label}</span>}
                </span>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
