import { Map as MapLibreMap, Marker, type StyleSpecification } from 'maplibre-gl'
import { Navigation, Waves } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { getLastSpot, rememberSpot } from '../../lib/lastSpot'
import '../../lib/maplibre'
import { satelliteConfig } from '../../lib/mapConfig'
import { clearMarkerDirections, createMarkerElement, setMarkerDirections, setMarkerValue } from './markers'
import { useMapForecast, useSpotForecast } from '../forecast/forecastApi'
import { useFavorites } from '../spots/useFavorites'
import { useSpots } from '../spots/useSpots'
import { SpotForecastCard } from './SpotForecastCard'
import { SpotPicker, type SpotNow } from './SpotPicker'

const DEFAULT_SLUG = 'maresias'
const MARESIAS_CENTER: [number, number] = [-45.557, -23.8]

// A Esri tem imagens de alta resolução nas praias: dá para chegar bem perto da arrebentação.
const MAX_ZOOM = Math.min(17.5, satelliteConfig.maxZoom)

/**
 * Satélite: Esri World Imagery, com as cores originais (fotos reais de alta resolução).
 * Só a foto, sem camadas por cima: nada aparece depois e troca de cor, e o mapa fica mais leve.
 * As fotos são de datas diferentes, então de longe aparecem emendas no mar (escolha do Nicolas:
 * prefere o visual real a uma camada de cor disfarçando).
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
  ],
}

export function MapPage() {
  const spotsState = useSpots()
  const spots = useMemo(() => (spotsState.status === 'ready' ? spotsState.spots : []), [spotsState])

  const [searchParams, setSearchParams] = useSearchParams()
  // Sem ?spot na URL, abre no último pico escolhido (aqui ou em Ondas); pico que não existe mais volta ao padrão.
  const requestedSlug = searchParams.get('spot') ?? getLastSpot() ?? DEFAULT_SLUG
  const selectedSlug = spots.length > 0 && !spots.some((s) => s.slug === requestedSlug) ? DEFAULT_SLUG : requestedSlug
  const selected = spots.find((s) => s.slug === selectedSlug)
  useEffect(() => {
    if (selected) rememberSpot(selected.slug)
  }, [selected])
  const [pickerOpen, setPickerOpen] = useState(false)

  // Previsão: alturas de todos os picos (marcadores e linha do tempo) e detalhes do pico escolhido.
  // ?hora=... (vindo do "próximo bom dia" do resumo): a linha do tempo vai até 48 h e abre naquela hora.
  const targetTime = searchParams.get('hora')
  const mapForecast = useMapForecast(targetTime ? 48 : 24)
  const spotForecast = useSpotForecast(selected?.slug, 2)
  const [hourIndex, setHourIndex] = useState(0)
  const [appliedTarget, setAppliedTarget] = useState<string | null>(null)
  if (targetTime && targetTime !== appliedTarget && mapForecast.status === 'ready') {
    setAppliedTarget(targetTime)
    const index = mapForecast.data.timesUtc.findIndex((t) => Date.parse(t) === Date.parse(targetTime))
    if (index >= 0) setHourIndex(index)
  }
  const { favorites, canFavorite, needsLogin, toggle: toggleFavorite } = useFavorites()

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  // O mapa só aparece quando a foto E a camada do mar estão prontas (evita a troca de cor visível).
  const [mapReady, setMapReady] = useState(false)
  // Na primeira vez o mapa nasce direto no pico; o "voo" animado fica para as trocas de pico.
  const positionedRef = useRef(false)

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

    // O mapa aparece depois de ir para o pico e carregar (ver efeito abaixo).
    // Se a API ou a rede demorarem, aparece mesmo assim após 3 s.
    const fallback = window.setTimeout(() => setMapReady(true), 3000)

    return () => {
      window.clearTimeout(fallback)
      map.remove()
      mapRef.current = null
      positionedRef.current = false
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

  // Escreve em cada marcador a altura da onda da hora escolhida. O anel-bússola (ondulação e vento)
  // aparece só no pico escolhido, para o mapa não ficar poluído.
  useEffect(() => {
    if (mapForecast.status !== 'ready') return
    const bySlug = new Map(mapForecast.data.spots.map((s) => [s.slug, s]))
    document.querySelectorAll<HTMLElement>('.spot-marker').forEach((el) => {
      const slug = el.dataset.slug ?? ''
      const forecast = bySlug.get(slug)
      const dot = el.querySelector<HTMLElement>('.spot-marker__dot')
      const dirs = el.querySelector<SVGSVGElement>('.spot-marker__dirs')
      if (dot) setMarkerValue(dot, forecast?.waveHeightsM[hourIndex] ?? null)
      if (!dirs) return

      if (slug !== selectedSlug) {
        clearMarkerDirections(dirs)
        return
      }
      const directions = {
        swellFromDeg: forecast?.swellDirectionsDeg[hourIndex] ?? null,
        windFromDeg: forecast?.windDirectionsDeg[hourIndex] ?? null,
        windKmh: forecast?.windSpeedsKmh[hourIndex] ?? null,
      }
      setMarkerDirections(dirs, directions)
    })
  }, [mapForecast, hourIndex, spots, selectedSlug])

  // Destaca o pico escolhido e leva o mapa até ele.
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.spot-marker').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.slug === selectedSlug)
    })
    const map = mapRef.current
    if (selected && map) {
      const camera = {
        center: [selected.longitude, selected.latitude] as [number, number],
        // Perto o bastante para ver a praia e a arrebentação (antes 12,4 mostrava a região inteira).
        zoom: 14.6,
        // Centraliza o pico na área livre entre a barra de cima e o cartão de baixo.
        padding: { top: 80, bottom: window.innerWidth >= 1024 ? 300 : 460, left: 0, right: 0 },
      }
      if (positionedRef.current) {
        map.flyTo({ ...camera, speed: 0.9, essential: true })
      } else {
        map.jumpTo(camera)
        positionedRef.current = true
        // "idle" = tudo que está na tela (foto e camada do mar) terminou de carregar.
        map.once('idle', () => setMapReady(true))
      }
    }
  }, [selected, selectedSlug])

  // Ondas e vento de cada pico na hora mostrada no mapa (para a lista de picos).
  const spotsNow = useMemo(
    () =>
      new Map<string, SpotNow>(
        mapForecast.status === 'ready'
          ? mapForecast.data.spots.map((s) => [s.slug, { heightM: s.waveHeightsM[hourIndex] ?? null, windKind: s.windKinds[hourIndex] ?? null }])
          : [],
      ),
    [mapForecast, hourIndex],
  )

  const place = selected ? `${selected.region.split(',')[0]}, ${selected.country}` : 'Carregando…'

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* O CSS do MapLibre põe position: relative no próprio container, por isso ele fica dentro de outro div */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${mapReady ? 'opacity-100' : 'opacity-0'}`}>
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {/* Degradês que dão profundidade e legibilidade aos controles */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-abyss/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-abyss/70 via-abyss/20 to-transparent" />

      {/* Com a lista de picos aberta, o mapa escurece atrás; tocar fora fecha a lista. */}
      {pickerOpen && (
        <div className="absolute inset-0 z-10 bg-abyss/55 backdrop-blur-[2px]" onClick={() => setPickerOpen(false)} aria-hidden="true" />
      )}

      {/* Barra superior */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] lg:px-6">
        <div className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
          <Navigation className="size-4 shrink-0 fill-white" />
          <span className="truncate">{place}</span>
        </div>

        <div className="relative">
          {/* Botão "Picos": borda neon em degradê (combina com o nome das praias) e a quantidade de picos. */}
          <button
            type="button"
            onClick={() => setPickerOpen((open) => !open)}
            className="neon-pill flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-extrabold"
            aria-expanded={pickerOpen}
          >
            <Waves className="size-4 text-sky-300" />
            Picos
            {spots.length > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sky-400 px-1.5 text-[11px] font-extrabold text-abyss">
                {spots.length}
              </span>
            )}
          </button>

          {pickerOpen && (
            <SpotPicker
              spots={spots}
              selectedSlug={selectedSlug}
              now={spotsNow}
              favorites={favorites}
              canFavorite={canFavorite}
              needsLogin={needsLogin}
              onToggleFavorite={toggleFavorite}
              onSelect={selectSpot}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </div>
      </header>

      {spotsState.status === 'error' && (
        <div className="glass absolute inset-x-4 top-20 mx-auto max-w-sm rounded-2xl px-4 py-3 text-center text-sm">
          Não foi possível carregar os picos. {spotsState.message}
        </div>
      )}

      {/* Cartão do pico escolhido, com a previsão */}
      {selected && (
        <section className="absolute inset-x-0 bottom-28 z-[5] mx-auto max-w-md px-4 lg:max-w-6xl">
          <SpotForecastCard
            spot={selected}
            mapForecast={mapForecast.status === 'ready' ? mapForecast.data : null}
            hours={spotForecast.status === 'ready' ? spotForecast.data.hours : null}
            tides={spotForecast.status === 'ready' ? spotForecast.data.tides : []}
            forecastError={spotForecast.status === 'error' ? spotForecast.message : null}
            hourIndex={hourIndex}
            onHourChange={setHourIndex}
            isFavorite={favorites.has(selected.slug)}
            canFavorite={canFavorite}
            needsLogin={needsLogin}
            onToggleFavorite={() => toggleFavorite(selected.slug)}
          />
        </section>
      )}
    </div>
  )
}
