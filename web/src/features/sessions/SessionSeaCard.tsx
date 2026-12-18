import { useSpotForecast, type ForecastHour } from '../forecast/forecastApi'
import { NowConditions } from '../forecast/NowConditions'
import { tideAt } from '../forecast/tide'
import type { Session } from './sessionApi'

/**
 * "O mar naquela hora", no mesmo visual do cartão do mapa: pico à esquerda e as condições guardadas
 * na sessão (ondas, bússola do swell/vento, relógio de maré). O relógio de maré usa as cheias e secas
 * da previsão quando o horário ainda está nela (sessões recentes); senão mostra só o nível do mar.
 */
export function SessionSeaCard({ session }: { session: Session }) {
  const forecast = useSpotForecast(session.spot.slug, 1)
  const c = session.conditions
  const started = new Date(session.startedAtUtc)

  const hour: ForecastHour | undefined = c ? { ...c, timeUtc: session.startedAtUtc, windGustKmh: null } : undefined
  const firstHour = forecast.status === 'ready' ? forecast.data.hours[0]?.timeUtc : undefined
  const tide = forecast.status === 'ready' && firstHour && started >= new Date(firstHour) ? tideAt(forecast.data.tides, session.startedAtUtc) : null

  const day = started.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
  const time = started.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const duration = session.durationMinutes ? `${Math.floor(session.durationMinutes / 60)} h ${String(session.durationMinutes % 60).padStart(2, '0')}` : null

  return (
    <section className="glass rounded-[24px] p-4 shadow-2xl shadow-black/40 lg:rounded-[26px] lg:px-6 lg:py-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <div className="min-w-0 lg:w-48 lg:shrink-0">
          <p className="text-[11px] font-bold tracking-widest text-white/50 uppercase">O mar naquela hora</p>
          <h2 className="truncate text-xl font-bold tracking-tight lg:text-2xl">{session.spot.name}</h2>
          <p className="truncate text-xs text-white/60 lg:text-sm">
            {day}, {time}
            {duration && ` · ${duration}`}
          </p>
        </div>
        {c ? (
          <NowConditions hour={hour} tide={tide} when={time} />
        ) : (
          <p className="rounded-xl bg-white/5 px-3 py-2.5 text-sm text-white/70 lg:flex-1">Não havia previsão guardada para esse horário.</p>
        )}
      </div>
    </section>
  )
}
