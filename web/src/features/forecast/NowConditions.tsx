import type { ReactNode } from 'react'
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
  /**
   * Versão enxuta no celular (cartão do mapa): reloginhos pequenos ao lado do número e textos menores,
   * para o cartão cobrir menos o mapa. No computador não muda nada.
   */
  compactOnPhone?: boolean
  /** Arrumação do celular em qualquer tela (para colunas estreitas, como a página da sessão). */
  alwaysStacked?: boolean
  /** No lugar do "Ondas · horário" pequeno: a hora em destaque (cartão do mapa). */
  timeSlot?: ReactNode
  /** Pinta a hora do "Ondas · ..." ("Hoje" da página Ondas): verde quando é agora, azul nas outras horas. */
  whenTone?: 'now' | 'later'
}

/**
 * Condições de uma hora: altura das ondas, bússola (swell/vento), relógio de maré e os textos de swell,
 * vento e maré. Usado no cartão do mapa, no "Hoje" da página Ondas e no "O mar naquela hora" da sessão.
 * Larguras fixas: trocar de hora muda os números, mas nada muda de tamanho.
 */
export function NowConditions({ hour, tide, when, compactOnPhone = false, alwaysStacked = false, timeSlot, whenTone }: Props) {
  const c = compactOnPhone
  // alwaysStacked: tira as classes "lg:" (as do computador), ficando com a arrumação do celular.
  const cx = (classes: string) => (alwaysStacked ? classes.split(' ').filter((k) => !k.startsWith('lg:')).join(' ') : classes)
  // Classes que só mudam no celular; a partir de "lg" (computador) as duas versões são iguais.
  const layout = c ? 'grid-cols-[1fr_auto_auto] gap-x-2.5 gap-y-1.5' : 'grid-cols-3 gap-x-3 gap-y-3'
  const dial = c ? '[&_svg]:size-12' : '[&_svg]:size-24'
  const label = c ? 'text-[9.5px]' : 'text-[11px]'
  const value = c ? 'text-[12px] whitespace-nowrap' : 'min-h-10 text-sm'

  return (
    // Celular: ondas em cima; embaixo, bússola em cima do Swell e relógio de maré em cima da Maré (colunas alinhadas).
    // Celular compacto: ondas, bússola e relógio numa linha só, textos embaixo.
    // Computador: tudo numa linha (ondas, bússola, relógio, textos).
    <div className={cx(`grid items-center ${layout} lg:flex lg:flex-nowrap lg:gap-x-4 lg:border-l lg:border-white/10 lg:pl-6`)}>
      <div className={cx(`whitespace-nowrap lg:col-span-1 lg:w-36 lg:shrink-0 ${c ? '' : 'col-span-3'}`)}>
        {timeSlot ?? (
          <p className={cx(`${label} font-bold tracking-widest text-white uppercase lg:text-[11px]`)}>
            Ondas ·{' '}
            <span className={whenTone === 'now' ? 'text-emerald-300' : whenTone === 'later' ? 'text-sky-300 [text-shadow:0_0_10px_rgb(56_189_248/0.6)]' : ''}>
              {when}
            </span>
          </p>
        )}
        <p className={cx(`font-display leading-none font-semibold tracking-tight lg:text-5xl ${c ? 'text-[2.4rem]' : 'text-5xl'}`)}>
          {hour ? formatNumber(hour.waveHeightM) : '…'}
          <span className="ml-1 text-lg font-medium text-white/55">m</span>
        </p>
        <p className={cx(`mt-1 text-white/60 tabular-nums lg:text-xs ${c ? 'text-[11px]' : 'text-xs'}`)}>
          {hour ? `${formatNumber(hour.wavePeriodS, 0)} s · ${cardinal(hour.waveDirectionDeg)} · ` : ''}
          {hour && <span className="text-violet-200/90">{formatNumber(hour.energyJm2, 0)} J/m²</span>}
        </p>
      </div>
      {/* Reloginhos: 96 px no "Hoje" do celular, 48 px no cartão compacto, 80 px no computador. */}
      <div className={cx(`${dial} lg:[&_svg]:size-20`)}>
        <Compass swellFromDeg={hour?.swellDirectionDeg ?? hour?.waveDirectionDeg ?? null} windFromDeg={hour?.windDirectionDeg ?? null} size={80} />
      </div>
      <div className={cx(`${dial} lg:[&_svg]:size-20 ${c ? '' : 'col-start-3'}`)}>
        <TideClock angle={tide?.angle ?? null} size={80} />
      </div>
      <dl className={cx(`col-span-3 grid min-w-0 grid-cols-3 gap-x-3 gap-y-2 tabular-nums lg:w-36 lg:shrink-0 lg:grid-cols-1 lg:text-sm`)}>
        <div className="min-w-0">
          <dt className={cx(`${label} font-bold tracking-widest text-cyan-300 uppercase lg:text-[11px]`)}>● Swell</dt>
          <dd className={cx(`${value} font-semibold lg:min-h-0 lg:truncate lg:text-sm lg:whitespace-nowrap`)}>
            {hour ? `${formatNumber(hour.swellHeightM)} m · ${formatNumber(hour.swellPeriodS, 0)} s · ${cardinal(hour.swellDirectionDeg)}` : '…'}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className={cx(`${label} font-bold tracking-widest whitespace-nowrap text-slate-300 uppercase lg:text-[11px]`)}>
            ● Vento{' '}
            {hour?.windKind && (
              <span title={WIND_KINDS[hour.windKind].hint} className={`font-semibold tracking-normal normal-case ${WIND_KINDS[hour.windKind].className}`}>
                {WIND_KINDS[hour.windKind].label}
              </span>
            )}
          </dt>
          <dd className={cx(`${value} font-semibold lg:min-h-0 lg:truncate lg:text-sm lg:whitespace-nowrap`)}>
            {hour ? `${formatNumber(hour.windSpeedKmh, 0)} km/h · ${cardinal(hour.windDirectionDeg)}` : '…'}
            {/* No cartão compacto do celular as rajadas ficam de fora (não cabem numa linha). */}
            {hour?.windGustKmh != null && <span className={cx(c ? 'hidden lg:inline' : '')}> · raj. {formatNumber(hour.windGustKmh, 0)}</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className={cx(`${label} font-bold tracking-widest text-emerald-300 uppercase lg:text-[11px]`)}>
            ● Maré
          </dt>
          <dd className={cx(`${value} font-semibold lg:min-h-0 lg:truncate lg:text-sm lg:whitespace-nowrap`)}>
            {tide
              ? `${tide.rising ? '▲' : '▼'} ${tide.next.isHigh ? 'cheia' : 'seca'} ${formatHour(tide.next.timeUtc)}`
              : hour?.seaLevelM != null
                ? `${hour.seaLevelM > 0 ? '+' : ''}${formatNumber(hour.seaLevelM)} m` // sem cheias/secas: só o nível do mar
                : '—'}
          </dd>
        </div>
      </dl>
    </div>
  )
}
