import { Map as MapLibreMap, Marker, type StyleSpecification } from 'maplibre-gl'
import { ChevronDown, Clock, Navigation } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import '../../lib/maplibre'
import { satelliteConfig } from '../../lib/mapConfig'
import { useSpots, type Spot } from '../spots/useSpots'

const DEFAULT_SLUG = 'maresias'
const MARESIAS_CENTER: [number, number] = [-45.557, -23.8]

// A Esri tem imagens de alta resolução nas praias: dá para chegar bem perto da arrebentação.
const MAX_ZOOM = Math.min(17.5, satelliteConfig.maxZoom)

/**
 * Satélite: Esri World Imagery (fotos reais de alta resolução, visual realista).
 * As fotos são de datas diferentes, o que deixa emendas no mar aberto; por isso há por cima
 * o polígono de água do OpenFreeMap (dados do OpenStreetMap): forte de longe, onde as emendas
 * são grandes, e quase transparente de perto, para a espuma das ondas aparecer.
 */
const MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: 'raster',
      tiles: [satelliteConfig.tiles],
      tileSize: 256,
      maxzoom: satelliteConfig.maxZoom,
      attribution: satelliteConfig.attribution,
    },
    openfreemap: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution:
        '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#04121f' } },
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      paint: {
        // Brilho natural, sombras um pouco levantadas e cor levemente mais viva.
        'raster-saturation': 0.12,
        'raster-brightness-max': 1,
        'raster-brightness-min': 0.15,
        'raster-contrast': 0.15,
        // Troca de imagem rápida ao dar zoom (o padrão de 300 ms deixa um "borrão" mais longo).
        'raster-fade-duration': 150,
      },
    },
    {
      id: 'ocean',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'water',
      paint: {
        // Próximo da cor natural do mar: quando esta camada chega (logo depois da foto), quase não se nota a troca.
        'fill-color': '#15506f',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.7, 12, 0.55, 14, 0.3, 16, 0.12, 17.5, 0.05],
        'fill-antialias': true,
      },
    },
  ],
}

const WAVES_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>'

/** Cria o marcador de um pico. O nome entra por textContent (nunca innerHTML) para evitar XSS. */
function createMarkerElement(spot: Spot, onSelect: (slug: string) => void): HTMLElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'spot-marker'
  button.dataset.slug = spot.slug
  button.setAttribute('aria-label', `Ver ${spot.name}`)

  const dot = document.createElement('span')
  dot.className = 'spot-marker__dot'
  dot.innerHTML = WAVES_ICON

  const label = document.createElement('span')
  label.className = 'spot-marker__label'
  label.textContent = spot.name

  button.append(dot, label)
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onSelect(spot.slug)
  })
  return button
}

/** Créditos exigidos pelas licenças das imagens e dos dados do mapa, em uma linha discreta. */
function MapCredits() {
  return (
    <p className="mt-3 text-[10px] leading-none text-white/30">
      {satelliteConfig.attribution} ·{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="hover:text-white/60">
        © OpenStreetMap
      </a>{' '}
      ·{' '}
      <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer" className="hover:text-white/60">
        OpenFreeMap
      </a>
    </p>
  )
}

export function MapPage() {
  const spotsState = useSpots()
  const spots = useMemo(() => (spotsState.status === 'ready' ? spotsState.spots : []), [spotsState])

  const [searchParams, setSearchParams] = useSearchParams()
  const selectedSlug = searchParams.get('spot') ?? DEFAULT_SLUG
  const selected = spots.find((s) => s.slug === selectedSlug)
  const [pickerOpen, setPickerOpen] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)

  const selectSpot = (slug: string) => {
    setSearchParams({ spot: slug }, { replace: true })
    setPickerOpen(false)
  }
  // Clique no marcador (listener criado dentro do efeito) sempre usa a versão atual de selectSpot.
  const onMarkerClick = useEffectEvent((slug: string) => selectSpot(slug))

  // Cria o mapa uma única vez.
  useEffect(() => {
    if (!containerRef.current) return
    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLE,
      center: MARESIAS_CENTER,
      zoom: 12,
      maxZoom: MAX_ZOOM,
      attributionControl: false,
      dragRotate: false,
      // Desempenho (PC e celulares mais simples):
      // telas de alta densidade renderizam no máximo em 2x (3x pesa muito e quase não se nota)...
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      // ...e guarda menos imagens na memória.
      maxTileCacheZoomLevels: 3,
      refreshExpiredTiles: false,
    })
    map.touchZoomRotate.disableRotation()
    // Os créditos obrigatórios (Esri, OpenStreetMap) ficam numa linha discreta no cartão do pico (MapCredits).
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Coloca um marcador por pico vindo da API.
  useEffect(() => {
    const map = mapRef.current
    if (!map || spots.length === 0) return
    const markers = spots.map((spot) =>
      new Marker({ element: createMarkerElement(spot, (slug) => onMarkerClick(slug)), anchor: 'center' })
        .setLngLat([spot.longitude, spot.latitude])
        .addTo(map),
    )
    return () => markers.forEach((m) => m.remove())
  }, [spots])

  // Destaca o pico escolhido e leva o mapa até ele.
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.spot-marker').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.slug === selectedSlug)
    })
    if (selected) {
      mapRef.current?.flyTo({ center: [selected.longitude, selected.latitude], zoom: 12.4,
        speed: 0.9,
        essential: true,
        // Centraliza o pico na área livre entre a barra de cima e o cartão de baixo.
        padding: { top: 80, bottom: 300, left: 0, right: 0 },
      })
    }
  }, [selected, selectedSlug])

  const spotsByCountry = useMemo(() => {
    const groups = new Map<string, Spot[]>()
    for (const spot of spots) groups.set(spot.country, [...(groups.get(spot.country) ?? []), spot])
    return [...groups.entries()]
  }, [spots])

  const place = selected ? `${selected.region.split(',')[0]}, ${selected.country}` : 'Carregando…'

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* O CSS do MapLibre põe position: relative no próprio container, por isso ele fica dentro de outro div */}
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {/* Degradês que dão profundidade e legibilidade aos controles */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-abyss/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-abyss/70 via-abyss/20 to-transparent" />

      {/* Barra superior */}
      <header className="absolute inset-x-0 top-0 mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
          <Navigation className="size-4 shrink-0 fill-white" />
          <span className="truncate">{place}</span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setPickerOpen((open) => !open)}
            className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
            aria-expanded={pickerOpen}
          >
            Picos
            <ChevronDown className={`size-4 transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>

          {pickerOpen && (
            <div className="glass absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl py-2 shadow-2xl">
              {spotsByCountry.map(([country, list]) => (
                <div key={country}>
                  <p className="px-4 pt-2 pb-1 text-[11px] font-bold tracking-widest text-swell/80 uppercase">{country}</p>
                  {list.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => selectSpot(spot.slug)}
                      className={`block w-full px-4 py-2 text-left text-sm hover:bg-white/10 ${spot.slug === selectedSlug ? 'text-swell' : ''}`}
                    >
                      {spot.name}
                      <span className="ml-1 text-white/50">· {spot.region.split(',')[0]}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </header>

      {spotsState.status === 'error' && (
        <div className="glass absolute inset-x-4 top-20 mx-auto max-w-sm rounded-2xl px-4 py-3 text-center text-sm">
          Não foi possível carregar os picos. {spotsState.message}
        </div>
      )}

      {/* Cartão do pico escolhido */}
      {selected && (
        <section className="absolute inset-x-0 bottom-32 mx-auto max-w-md px-4">
          <div className="glass rounded-3xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold tracking-tight">{selected.name}</h1>
                <p className="text-sm text-white/60">
                  {selected.region} · {selected.country}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
                <Clock className="size-3.5" />
                Previsão em breve
              </span>
            </div>
            {selected.description && <p className="mt-3 text-sm leading-relaxed text-white/80">{selected.description}</p>}
            <MapCredits />
          </div>
        </section>
      )}
    </div>
  )
}
