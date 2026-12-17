import { Compass } from './Compass'
import type { ForecastHour } from './forecastApi'
import { WIND_KINDS, cardinal, formatHour, formatNumber } from './forecastFormat'
import type { TideState } from './tide'
import { TideClock } from './TideClock'

interface Props {
  hour: ForecastHour | undefined
  tide: TideState | null
  /** Texto da hora mostrada: "agora" ou "qui, 14:00". */
  when: string
}

/**
 * Condições de uma hora: altura das ondas, bússola (swell/vento), relógio de maré e os textos de swell,
 * vento e maré. Usado no cartão do mapa e no "Hoje" da página Ondas.
 * Larguras fixas: trocar de hora muda os números, mas nada muda de tamanho.
 */
export function NowConditions({ hour, tide, when }: Props) {
  return (
    // Celular: ondas em cima; embaixo, bússola em cima do Swell e relógio de maré em cima da Maré (colunas alinhadas).
    // Computador: tudo numa linha (ondas, bússola, relógio, textos).
    <div className="grid grid-cols-3 items-center gap-x-3 gap-y-3 lg:flex lg:flex-nowrap lg:gap-x-4 lg:border-l lg:border-white/10 lg:pl-6">
      <div className="col-span-3 whitespace-nowrap lg:w-36 lg:shrink-0">
        <p className="text-[11px] font-bold tracking-widest text-white/50 uppercase">Ondas · {when}</p>
        <p className="font-display text-5xl leading-none font-semibold tracking-tight">
          {hour ? formatNumber(hour.waveHeightM) : '…'}
          <span className="ml-1 text-lg font-medium text-white/55">m</span>
        </p>
        <p className="mt-1 text-xs text-white/60 tabular-nums">
          {hour ? `${formatNumber(hour.wavePeriodS, 0)} s · ${cardinal(hour.waveDirectionDeg)} · ` : ''}
          {hour && <span className="text-violet-200/90">{formatNumber(hour.energyJm2, 0)} J/m²</span>}
        </p>
      </div>
      {/* No celular os reloginhos ficam maiores (96 px); no computador, 80 px. */}
      <div className="[&_svg]:size-24 lg:[&_svg]:size-20">
        <Compass swellFromDeg={hour?.swellDirectionDeg ?? hour?.waveDirectionDeg ?? null} windFromDeg={hour?.windDirectionDeg ?? null} size={80} />
      </div>
      <div className="col-start-3 [&_svg]:size-24 lg:[&_svg]:size-20">
        <TideClock angle={tide?.angle ?? null} size={80} />
      </div>
      <dl className="col-span-3 grid min-w-0 grid-cols-3 gap-x-3 gap-y-2 text-sm tabular-nums lg:w-36 lg:shrink-0 lg:grid-cols-1">
        <div>
          <dt className="text-[11px] font-bold tracking-widest text-cyan-300 uppercase">● Swell</dt>
          <dd className="min-h-10 font-semibold lg:min-h-0 lg:truncate lg:whitespace-nowrap">
            {hour ? `${formatNumber(hour.swellHeightM)} m · ${formatNumber(hour.swellPeriodS, 0)} s · ${cardinal(hour.swellDirectionDeg)}` : '…'}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold tracking-widest text-orange-300 uppercase">
            ● Vento{' '}
            {hour?.windKind && (
              <span title={WIND_KINDS[hour.windKind].hint} className={`font-semibold tracking-normal normal-case ${WIND_KINDS[hour.windKind].className}`}>
                {WIND_KINDS[hour.windKind].label}
              </span>
            )}
          </dt>
          <dd className="min-h-10 font-semibold lg:min-h-0 lg:truncate lg:whitespace-nowrap">
            {hour ? `${formatNumber(hour.windSpeedKmh, 0)} km/h · ${cardinal(hour.windDirectionDeg)} · raj. ${formatNumber(hour.windGustKmh, 0)}` : '…'}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold tracking-widest text-emerald-300 uppercase">
            ● Maré <span className="font-semibold tracking-normal normal-case text-white/40">estimada</span>
          </dt>
          <dd className="min-h-10 font-semibold lg:min-h-0 lg:truncate lg:whitespace-nowrap">
            {tide ? `${tide.rising ? '▲' : '▼'} ${tide.next.isHigh ? 'cheia' : 'seca'} ${formatHour(tide.next.timeUtc)}` : '—'}
          </dd>
        </div>
      </dl>
    </div>
  )
}
