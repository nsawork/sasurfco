import { Star, Waves, Wind } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { getLastSpot, rememberSpot } from '../../lib/lastSpot'
import { LockedFavoriteButton } from '../spots/LockedFavoriteButton'
import { useFavorites } from '../spots/useFavorites'
import { useSpots, type Spot } from '../spots/useSpots'
import { DirectionArrow } from './ForecastBits'
import { useSpotForecast, type ForecastHour, type TideExtreme } from './forecastApi'
import { WIND_KINDS, cardinal, formatHour, formatNumber } from './forecastFormat'
import { tideAt } from './tide'
import { EnergyChart } from './EnergyChart'
import { SelectedTime } from './SelectedTime'
import { SunlightPill } from './SunlightPill'
import { WeatherChips } from './Weather'
import { weatherLook } from './weatherLook'
import { TideChart } from './TideChart'
import { TodayCard } from './TodayCard'
import { WaveChart } from './WaveChart'
import { useMediaQuery } from '../../lib/useMediaQuery'

const DAYS = 7
/** Dias no gráfico grande quando a tela é de celular. */
const PHONE_CHART_DAYS = 3
/** A partir deste dia (contando hoje como 1) a previsão é mostrada como tendência. */
const TREND_FROM_DAY = 6
const DEFAULT_SLUG = 'maresias'
/** Horários mostrados em cada cartão de dia. */
const CARD_HOURS = [6, 9, 12, 15, 18]

/** /ondas?spot=maresias — previsão completa de um pico: gráfico dos 7 dias e um cartão por dia. */
export function WavesPage() {
  const spotsState = useSpots()
  const { favorites, canFavorite, needsLogin, toggle } = useFavorites()
  const [params, setParams] = useSearchParams()
  // Sem ?spot na URL, abre no último pico escolhido (aqui ou no Mapa); pico que não existe mais volta ao padrão.
  const requestedSlug = params.get('spot') ?? getLastSpot() ?? DEFAULT_SLUG
  const slug =
    spotsState.status === 'ready' && !spotsState.spots.some((s) => s.slug === requestedSlug) ? DEFAULT_SLUG : requestedSlug

  const forecast = useSpotForecast(slug, DAYS)
  const hours = useMemo(() => (forecast.status === 'ready' ? forecast.data.hours : []), [forecast])
  const [selected, setSelected] = useState(0)
  const tides = useMemo(() => (forecast.status === 'ready' ? forecast.data.tides : []), [forecast])
  const hour = hours[Math.min(selected, hours.length - 1)]
  const tide = hour ? tideAt(tides, hour.timeUtc) : null

  // No celular o gráfico grande mostra só 3 dias (7 ficaria apertado demais); os outros dias estão nos cartões.
  const isPhone = useMediaQuery('(max-width: 639px)')
  const chartDays = isPhone ? PHONE_CHART_DAYS : DAYS
  const chartHours = useMemo(() => hours.slice(0, chartDays * 24), [hours, chartDays])
  const chartSelected = Math.min(selected, chartHours.length - 1)

  const days = useMemo(() => groupByDay(hours), [hours])
  const tidesOf = (dayKey: string) => tides.filter((t) => new Date(t.timeUtc).toDateString() === dayKey)

  const spots = useMemo(() => {
    const list = spotsState.status === 'ready' ? [...spotsState.spots] : []
    // Favoritos primeiro, depois em ordem alfabética.
    return list.sort((a, b) => Number(favorites.has(b.slug)) - Number(favorites.has(a.slug)) || a.name.localeCompare(b.name))
  }, [spotsState, favorites])
  const spot = spots.find((s) => s.slug === slug)
  useEffect(() => {
    if (spot) rememberSpot(spot.slug)
  }, [spot])

  function chooseSpot(next: Spot) {
    setParams({ spot: next.slug }, { replace: true })
    setSelected(0)
  }

  return (
    <main className="relative isolate min-h-full">

      <div className="mx-auto max-w-6xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:px-10 lg:pt-10">
        {/* Picos: abas só com o nome; a escolhida fica branca com uma linha azul brilhante embaixo.
            Só arrasta para os lados: o dedo aqui não sobe nem desce a página (touch-pan-x). */}
        <div className="no-scrollbar -mx-4 flex touch-pan-x gap-6 overflow-x-auto overflow-y-hidden overscroll-x-contain border-b border-white/15 px-4 lg:mx-0 lg:px-0" role="tablist">
          {spots.map((s) => {
            const active = s.slug === slug
            return (
              <button
                key={s.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => chooseSpot(s)}
                className={`relative flex shrink-0 items-center gap-1.5 pt-1 pb-2.5 text-[15px] font-bold transition ${
                  active ? 'text-white' : 'text-white/55 hover:text-white/85'
                }`}
              >
                {favorites.has(s.slug) && <Star className="size-3.5 fill-amber-300 text-amber-300" />}
                {s.name}
                {active && (
                  <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgb(56_189_248/0.9)]" />
                )}
              </button>
            )
          })}
        </div>

        {/* Cabeçalho: pico + hora escolhida no gráfico */}
        {/* Sem quebra de linha: o número fica sempre à direita, e o texto da esquerda encolhe se faltar espaço. */}
        <div className="mt-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-3xl font-bold tracking-tight">{spot?.name ?? 'Ondas'}</h1>
              {canFavorite && spot && (
                <button
                  type="button"
                  onClick={() => toggle(spot.slug)}
                  aria-pressed={favorites.has(spot.slug)}
                  aria-label={favorites.has(spot.slug) ? 'Tirar dos favoritos' : 'Marcar como favorito'}
                  className="grid size-9 place-items-center rounded-full bg-white/10 hover:bg-white/20"
                >
                  <Star className={`size-4.5 ${favorites.has(spot.slug) ? 'fill-amber-300 text-amber-300' : 'text-white/70'}`} />
                </button>
              )}
              {needsLogin && spot && (
                <LockedFavoriteButton className="grid size-9 place-items-center rounded-full bg-white/10 hover:bg-white/20" starClassName="size-4.5" />
              )}
            </div>
            <p className="truncate text-sm text-white/60">{spot ? spot.region : hour ? '' : 'carregando…'}</p>
            {/* Hora escolhida em destaque: verde "AGORA" ou azul "QUI 14:00" com "daqui a 5 h". */}
            <div className="mt-1.5">
              <SelectedTime iso={hour?.timeUtc} index={selected} />
              {/* Luz da hora escolhida: ☀ da primeira à última luz; de noite, 🌙 quando volta a luz. */}
              {spot && <SunlightPill iso={hour?.timeUtc} latitude={spot.latitude} longitude={spot.longitude} />}
            </div>
          </div>
          {hour && (
            <p className="shrink-0 font-display text-6xl leading-none font-bold tracking-tight tabular-nums">
              {formatNumber(hour.waveHeightM)}
              <span className="ml-1 text-2xl font-semibold text-white/60">m</span>
            </p>
          )}
        </div>

        {forecast.status === 'error' && <p className="mt-6 rounded-2xl bg-abyss/50 px-4 py-3 text-white/75">{forecast.message}</p>}
        {forecast.status === 'loading' && <p className="mt-6 text-white/60">Carregando a previsão…</p>}

        {hour && (
          <>
            {/* Detalhes da hora escolhida */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Detail label="Período · direção" value={`${formatNumber(hour.wavePeriodS, 0)} s · ${cardinal(hour.waveDirectionDeg)}`} degrees={hour.waveDirectionDeg} />
              <Detail label="Swell" value={`${formatNumber(hour.swellHeightM)} m · ${formatNumber(hour.swellPeriodS, 0)} s`} degrees={hour.swellDirectionDeg} />
              <Detail
                label={
                  <>
                    Vento{' '}
                    {hour.windKind && (
                      <span title={WIND_KINDS[hour.windKind].hint} className={`tracking-normal normal-case ${WIND_KINDS[hour.windKind].className}`}>
                        {WIND_KINDS[hour.windKind].label}
                      </span>
                    )}
                  </>
                }
                value={`${formatNumber(hour.windSpeedKmh, 0)} km/h · ${cardinal(hour.windDirectionDeg)}`}
                degrees={hour.windDirectionDeg}
              />
              <Detail label="Rajadas" value={`${formatNumber(hour.windGustKmh, 0)} km/h`} degrees={null} />
              <Detail
                label="Maré"
                labelClass="text-emerald-200/80"
                value={tide ? `${tide.rising ? '▲' : '▼'} ${tide.next.isHigh ? 'cheia' : 'seca'} ${formatHour(tide.next.timeUtc)}` : '—'}
                degrees={null}
              />
              <Detail label="Energia" labelClass="text-violet-200/85" value={`${formatNumber(hour.energyJm2, 0)} J/m²`} degrees={null} />
            </div>

            {/* Clima da hora: tempo, chuva, UV, água e roupa sugerida */}
            <WeatherChips hour={hour} />

            {/* Gráfico dos 7 dias */}
            <section className="mt-4 rounded-3xl border border-white/12 bg-abyss/50 p-4 sm:p-5">
              <div className="mb-2 flex items-center justify-between text-xs text-white/55">
                <span className="flex items-center gap-1.5 font-semibold tracking-wide uppercase">
                  <Waves className="size-3.5" /> Altura das ondas · {chartDays} dias
                </span>
                <span className="hidden sm:inline">Passe o dedo ou o mouse no gráfico</span>
              </div>
              <WaveChart hours={chartHours} selected={chartSelected} onSelect={setSelected} />
              <WindStrip hours={chartHours} />
              <TideChart hours={chartHours} tides={tides} selected={chartSelected} onSelect={setSelected} />
              <EnergyChart hours={chartHours} selected={chartSelected} onSelect={setSelected} />
            </section>

            {/* Hoje grande (igual ao cartão do mapa) e os outros 6 dias em grade: 3 + 3 no computador, 2 + 2 + 2 no tablet */}
            {days.length > 0 && (
              <div className="mt-5">
                <TodayCard
                  todayHours={days[0].hours}
                  next24={hours.slice(0, 24)}
                  todayTides={tidesOf(days[0].key)}
                  allTides={tides}
                  selected={selected}
                  onSelect={setSelected}
                />
              </div>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {days.slice(1).map((day, i) => (
                <DayCard key={day.key} index={i + 1} hours={day.hours} tides={tidesOf(day.key)} />
              ))}
            </div>

            {forecast.status === 'ready' && forecast.data.isStale && (
              <p className="mt-4 text-xs text-amber-200/80">A previsão pode estar desatualizada (o provedor não respondeu).</p>
            )}
          </>
        )}
      </div>
    </main>
  )
}

function Detail({ label, value, degrees, labelClass = 'text-white/55' }: { label: ReactNode; value: string; degrees: number | null; labelClass?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/12 bg-abyss/50 px-4 py-3">
      <p className={`truncate text-[11px] font-semibold tracking-wide uppercase ${labelClass}`}>{label}</p>
      <p className="mt-1 flex items-center gap-1.5 font-semibold whitespace-nowrap tabular-nums">
        <DirectionArrow degrees={degrees} className="size-4 text-swell" />
        <span className="truncate">{value}</span>
      </p>
    </div>
  )
}

/**
 * Vento embaixo do gráfico, em horas redondas: 00h e 12h no celular, 00h/06h/12h/18h em telas maiores.
 * Cada horário fica exatamente embaixo do ponto da sua hora no gráfico (mesma conta de posição dele).
 */
function WindStrip({ hours }: { hours: ForecastHour[] }) {
  const last = Math.max(1, hours.length - 1)
  const row = (every: number, className: string) => (
    // ml-11 = largura da régua do gráfico (w-9) + o espaço entre elas (gap-2)
    <div className={`relative mt-2 ml-11 h-[4.5rem] border-t border-white/10 ${className}`}>
      {hours.map((h, i) => {
        const pct = (i / last) * 100
        // Pula as horas que não são redondas e as que ficariam cortadas nas bordas.
        if (new Date(h.timeUtc).getHours() % every !== 0 || pct < 2 || pct > 98) return null
        return (
          <div
            key={h.timeUtc}
            className="absolute top-2 flex w-9 -translate-x-1/2 flex-col items-center text-[10px] text-white/55"
            style={{ left: `${pct}%` }}
          >
            <span>{formatHour(h.timeUtc).slice(0, 2)}h</span>
            <DirectionArrow degrees={h.windDirectionDeg} className="my-0.5 size-3.5 text-swell" />
            <span className="font-semibold text-white/80">{formatNumber(h.windSpeedKmh, 0)}</span>
            {h.windKind && <span className={`text-[9px] ${WIND_KINDS[h.windKind].className}`}>{WIND_KINDS[h.windKind].label}</span>}
          </div>
        )
      })}
    </div>
  )
  return (
    <>
      {row(12, 'sm:hidden')}
      {row(6, 'hidden sm:block')}
      <p className="mt-1 text-[10px] text-white/50">Vento em km/h · a seta aponta para onde ele sopra.</p>
    </>
  )
}

function DayCard({ index, hours, tides }: { index: number; hours: ForecastHour[]; tides: TideExtreme[] }) {
  const heights = hours.map((h) => h.waveHeightM).filter((v): v is number => v != null)
  const winds = hours.map((h) => h.windSpeedKmh).filter((v): v is number => v != null)
  const avgWind = winds.length ? winds.reduce((a, b) => a + b, 0) / winds.length : null
  const energies = hours.map((h) => h.energyJm2).filter((v): v is number => v != null)
  const first = hours[0]
  const shown = hours.filter((h) => CARD_HOURS.includes(new Date(h.timeUtc).getHours()))
  const isTrend = index + 1 >= TREND_FROM_DAY

  return (
    <article className={`rounded-3xl border bg-abyss/50 p-4 ${index === 0 ? 'border-sky-400/60 shadow-[0_0_24px_rgb(14_165_233/0.25)]' : 'border-white/12'}`}>
      <div className="flex items-center justify-between">
        <h2 className="font-bold capitalize">{index === 0 ? 'Hoje' : index === 1 ? 'Amanhã' : dayLabel(first.timeUtc)}</h2>
        {isTrend && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/60">tendência</span>}
      </div>
      <p className="mt-1 font-display text-3xl font-bold tracking-tight">
        {heights.length ? `${formatNumber(Math.min(...heights))}–${formatNumber(Math.max(...heights))}` : '—'}
        <span className="ml-1 text-base font-semibold text-white/60">m</span>
      </p>
      <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-white/60">
        swell {formatNumber(first.swellHeightM)} m
        <DirectionArrow degrees={first.swellDirectionDeg} className="size-3 text-swell" />
        {cardinal(first.swellDirectionDeg)} · vento médio {formatNumber(avgWind, 0)} km/h
      </p>
      {energies.length > 0 && (
        <p className="mt-1 text-xs text-violet-100/75">
          <span className="text-violet-200/60">energia</span> {formatNumber(Math.min(...energies), 0)}–{formatNumber(Math.max(...energies), 0)} J/m²
        </p>
      )}
      {tides.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs text-emerald-100/75">
          <span className="text-emerald-200/60">maré</span>
          {tides.map((t) => (
            <span key={t.timeUtc}>
              {t.isHigh ? '▲' : '▼'} {formatHour(t.timeUtc)}
            </span>
          ))}
        </p>
      )}
      {shown.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {shown.map((h) => (
            <li key={h.timeUtc} className="grid grid-cols-[2.25rem_3.25rem_1fr_2.25rem_auto] items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-1.5 text-sm">
              <span className="text-white/55">{formatHour(h.timeUtc).slice(0, 2)}h</span>
              {/* Tempo naquela hora: sol, nuvens, chuva... e a temperatura do ar */}
              <span className="whitespace-nowrap tabular-nums" title={weatherLook(h)?.label}>
                {weatherLook(h)?.icon ?? ''}
                {h.airTempC != null && <span className="ml-0.5 text-xs text-white/70">{formatNumber(h.airTempC, 0)}°</span>}
              </span>
              <span className="font-semibold">{formatNumber(h.waveHeightM)} m</span>
              <span className="text-white/55">{formatNumber(h.wavePeriodS, 0)} s</span>
              <span className="flex items-center justify-end gap-1 text-white/75">
                <Wind className="size-3 text-white/50" />
                <DirectionArrow degrees={h.windDirectionDeg} className="size-3.5 text-swell" />
                {formatNumber(h.windSpeedKmh, 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

/** Agrupa as horas pelo dia no fuso de quem está vendo. */
function groupByDay(hours: ForecastHour[]) {
  const groups = new Map<string, ForecastHour[]>()
  for (const h of hours) {
    const key = new Date(h.timeUtc).toDateString()
    groups.set(key, [...(groups.get(key) ?? []), h])
  }
  return [...groups.entries()].map(([key, list]) => ({ key, hours: list })).slice(0, DAYS)
}

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })
}
