import type { ReactNode } from 'react'
import type { SpotForecast } from '../forecast/forecastApi'
import { formatHour, formatNumber } from '../forecast/forecastFormat'
import { MiniChart } from '../forecast/MiniChart'
import { NowConditions } from '../forecast/NowConditions'
import { WeatherLine } from '../forecast/Weather'
import { seaView, useSeaDay } from './seaDay'
import type { Session } from './sessionApi'

interface Props {
  session: Session
  /** Previsão do dia já buscada (feed). Sem ela, o cartão busca sozinho (página da sessão). */
  day?: SpotForecast | null
  /** Sempre empilhado, como no celular (para caber no feed, que é estreito até no computador). */
  stacked?: boolean
  /** Algo no fim do cartão (ex.: o botão "Fechar" no feed). */
  children?: ReactNode
}

/**
 * "O mar naquela hora": igual ao cartão "Hoje" da página Ondas, mas do dia da sessão. À esquerda o pico,
 * a variação das ondas no dia e as marés; no meio as condições guardadas na sessão; à direita o gráfico
 * do dia inteiro (00h–23h) parado na hora da sessão, com a altura num quadradinho.
 * Na página da sessão, no computador, sai da coluna estreita e fica largo como na página Ondas.
 */
export function SessionSeaCard({ session, day, stacked = false, children }: Props) {
  const own = useSeaDay(session.id, day === undefined)
  const { hour, hours, index, tide, dayTides, heights, when } = seaView(session, day === undefined ? own : day)

  const wide = !stacked
  return (
    <article
      className={`rounded-[26px] border border-sky-400/60 bg-abyss/50 p-4 shadow-[0_0_24px_rgb(14_165_233/0.25)] backdrop-blur-sm ${
        wide ? 'lg:relative lg:left-1/2 lg:w-[min(1180px,calc(100vw-96px))] lg:-translate-x-1/2 lg:px-6 lg:py-5' : ''
      }`}
    >
      <div className={`flex flex-col gap-4 ${wide ? 'lg:flex-row lg:items-center lg:gap-4' : ''}`}>
        <div className={wide ? 'lg:w-44 lg:shrink-0' : ''}>
          <h2 className="truncate text-2xl font-bold tracking-tight">{session.spot.name}</h2>
          <p className="font-display text-xl font-semibold text-white/85 tabular-nums">
            {heights.length ? `${formatNumber(Math.min(...heights))}–${formatNumber(Math.max(...heights))}` : '—'}
            <span className="ml-1 text-sm text-white/55">m</span>
          </p>
          {dayTides.length > 0 && (
            <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-emerald-100/75">
              <span className="text-emerald-200/60">maré</span>
              {dayTides.map((t) => (
                <span key={t.timeUtc}>
                  {t.isHigh ? '▲' : '▼'} {formatHour(t.timeUtc)}
                </span>
              ))}
            </p>
          )}
        </div>

        {hour ? (
          <div className="min-w-0">
            {/* A hora da sessão em azul, como as horas escolhidas no "Hoje" da página Ondas (verde é só o "agora"). */}
            <NowConditions hour={hour} tide={tide} when={when} alwaysStacked={stacked} whenTone="later" />
            {/* Clima daquela hora (tempo, temperatura, chuva, água e roupa), igual ao "Hoje". */}
            <WeatherLine hour={hour} />
          </div>
        ) : (
          <p className={`rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/70 ${wide ? 'lg:flex-1' : ''}`}>Não havia previsão guardada para esse horário.</p>
        )}

        {hours.length > 1 && index >= 0 && (
          <div className={`min-w-0 ${wide ? 'lg:flex-1' : ''}`}>
            <p className="mb-1 text-[11px] font-bold tracking-widest text-white/50 uppercase">O mar naquela hora</p>
            <MiniChart heights={hours.map((h) => h.waveHeightM)} times={hours.map((h) => h.timeUtc)} index={index} onChange={() => {}} locked />
          </div>
        )}
      </div>
      {children}
    </article>
  )
}
