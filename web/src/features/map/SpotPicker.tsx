import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatNumber } from '../forecast/forecastFormat'
import type { Spot } from '../spots/useSpots'

interface Props {
  spots: Spot[]
  selectedSlug: string | null
  /** Altura das ondas de cada pico na hora mostrada no mapa (slug → metros). */
  heights: Map<string, number | null>
  onSelect(slug: string): void
  onClose(): void
}

const STATES: Record<string, string> = {
  SP: 'São Paulo',
  RJ: 'Rio de Janeiro',
  SC: 'Santa Catarina',
  PR: 'Paraná',
  RS: 'Rio Grande do Sul',
  ES: 'Espírito Santo',
  BA: 'Bahia',
  PE: 'Pernambuco',
  RN: 'Rio Grande do Norte',
  CE: 'Ceará',
}

/** "São Sebastião, SP" → { city: "São Sebastião", state: "São Paulo" }. */
function splitRegion(region: string) {
  const [city, uf = ''] = region.split(',').map((s) => s.trim())
  return { city, state: STATES[uf] ?? (uf || 'Outros') }
}

/** Sem acento e minúsculo: "Itaúna" e "itauna" viram a mesma coisa na busca. */
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Lista de picos do mapa: busca por nome ou cidade, agrupada por estado, com a altura das ondas. */
export function SpotPicker({ spots, selectedSlug, heights, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const q = normalize(query.trim())
    const found = spots.filter((s) => !q || normalize(`${s.name} ${s.region}`).includes(q))
    const byState = new Map<string, Spot[]>()
    for (const spot of found) {
      const { state } = splitRegion(spot.region)
      byState.set(state, [...(byState.get(state) ?? []), spot])
    }
    return [...byState.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [spots, query])

  return (
    <div
      className="glass absolute right-0 mt-2 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-2xl pb-2 shadow-2xl"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <label className="m-3 flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.07] px-3 py-2 focus-within:border-sky-400/60">
        <Search className="size-4 shrink-0 text-white/50" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar pico ou cidade…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-white/40"
          aria-label="Buscar pico ou cidade"
        />
      </label>

      <div className="no-scrollbar max-h-[60vh] overflow-y-auto">
        {groups.length === 0 && <p className="px-4 py-3 text-sm text-white/55">Nenhum pico encontrado.</p>}
        {groups.map(([state, list]) => (
          <div key={state}>
            <p className="px-4 pt-2 pb-1 text-[11px] font-bold tracking-widest text-swell/80 uppercase">{state}</p>
            {list.map((spot) => {
              const height = heights.get(spot.slug) ?? null
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => onSelect(spot.slug)}
                  className={`flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-white/10 ${spot.slug === selectedSlug ? 'text-swell' : ''}`}
                >
                  <span className="truncate">
                    {spot.name}
                    <span className="ml-1 text-white/50">· {splitRegion(spot.region).city}</span>
                  </span>
                  <span className="ml-auto shrink-0 font-display font-semibold tabular-nums">
                    {height == null ? '—' : `${formatNumber(height)} m`}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
