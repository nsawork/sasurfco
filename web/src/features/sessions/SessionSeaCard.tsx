import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { ForecastHour, SpotForecast } from '../forecast/forecastApi'
import { formatHour, formatNumber } from '../forecast/forecastFormat'
import { MiniChart } from '../forecast/MiniChart'
import { NowConditions } from '../forecast/NowConditions'
import { tideAt } from '../forecast/tide'
import type { Session } from './sessionApi'

/**
 * "O mar naquela hora": igual ao cartão "Hoje" da página Ondas, mas do dia da sessão. À esquerda o pico,
 * a variação das ondas no dia e as marés; no meio as condições guardadas na sessão; à direita o gráfico
 * do dia inteiro (00h–23h) parado na hora da sessão, com a altura num quadradinho.
 * No computador sai da coluna estreita da página e fica largo como na página Ondas.
 */
export function SessionSeaCard({ session }: { session: Session }) {
  const { authRequest } = useAuth()
  const [day, setDay] = useState<SpotForecast | null>(null)

  useEffect(() => {
    authRequest<SpotForecast>(`/api/sessions/${session.id}/sea-day`).then(setDay, () => setDay(null))
  }, [session.id, authRequest])

  const c = session.conditions
  const started = new Date(session.startedAtUtc)
  const hours = day?.hours ?? []
  const tides = day?.tides ?? []
  const index = hours.findIndex((h) => sameHour(new Date(h.timeUtc), started))
  const dayHour = index >= 0 ? hours[index] : undefined
  // Condições guardadas na sessão; rajada (não guardada) vem da previsão daquela hora.
  const hour: ForecastHour | undefined = c ? { ...c, timeUtc: session.startedAtUtc, windGustKmh: dayHour?.windGustKmh ?? null } : dayHour
  const heights = hours.map((h) => h.waveHeightM).filter((v): v is number => v != null)
  const dayTides = tides.filter((t) => new Date(t.timeUtc).toDateString() === started.toDateString())

  const when = `${started.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}, ${formatHour(session.startedAtUtc)}`

  return (
    <article className="rounded-[26px] border border-sky-400/60 bg-abyss/50 p-4 shadow-[0_0_24px_rgb(14_165_233/0.25)] backdrop-blur-sm lg:relative lg:left-1/2 lg:w-[min(1180px,calc(100vw-96px))] lg:-translate-x-1/2 lg:px-6 lg:py-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-4">
        <div className="lg:w-44 lg:shrink-0">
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
          <NowConditions hour={hour} tide={tideAt(tides, session.startedAtUtc)} when={when} />
        ) : (
          <p className="rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/70 lg:flex-1">Não havia previsão guardada para esse horário.</p>
        )}

        {hours.length > 1 && index >= 0 && (
          <div className="min-w-0 lg:flex-1">
            <p className="mb-1 text-[11px] font-bold tracking-widest text-white/50 uppercase">O mar naquela hora</p>
            <MiniChart heights={hours.map((h) => h.waveHeightM)} times={hours.map((h) => h.timeUtc)} index={index} onChange={() => {}} locked />
          </div>
        )}
      </div>
    </article>
  )
}

function sameHour(a: Date, b: Date) {
  return Math.floor(a.getTime() / 3_600_000) === Math.floor(b.getTime() / 3_600_000)
}
