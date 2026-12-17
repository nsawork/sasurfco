import type { ReactNode } from 'react'
import type { ForecastHour, TideExtreme } from './forecastApi'
import { formatHour, formatNumber } from './forecastFormat'
import { LineChart } from './LineChart'

interface Props {
  hours: ForecastHour[]
  tides: TideExtreme[]
  selected: number
  onSelect(index: number): void
}

/**
 * Curva da maré estimada, na mesma linha do tempo do gráfico das ondas, com régua em metros.
 * Bolinhas cheias = maré cheia, vazadas = seca, com o horário.
 */
export function TideChart({ hours, tides, selected, onSelect }: Props) {
  const values = hours.map((h) => h.seaLevelM)
  const known = values.filter((v): v is number => v != null)
  if (known.length < 2 || hours.length < 2) return null

  // Régua que cobre da menor à maior altura: passos de 0,2 m, ou 0,4 m quando a maré varia muito (poucos números).
  const step = Math.max(...known) - Math.min(...known) > 0.6 ? 0.4 : 0.2
  const low = Math.floor(Math.min(...known) / step) * step
  const high = Math.max(low + 2 * step, Math.ceil(Math.max(...known) / step) * step)
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => Math.round((low + i * step) * 10) / 10)

  // Posição de um horário em "horas desde o início" (pode ser fracionada: 13:30 = meio caminho).
  const start = new Date(hours[0].timeUtc).getTime()
  const indexOf = (iso: string) => (new Date(iso).getTime() - start) / 3_600_000
  const shown = tides.filter((t) => indexOf(t.timeUtc) >= 0 && indexOf(t.timeUtc) <= hours.length - 1)

  return (
    <ChartSection title="Maré estimada" hint="nível do mar em relação ao médio · horários aproximados" color="text-emerald-200/80">
      <LineChart
        values={values}
        selected={selected}
        onSelect={onSelect}
        ticks={ticks}
        low={low}
        high={high}
        strongTick={0}
        formatTick={(t) => `${formatNumber(t)} m`}
        stroke="#a7f3d0"
        fill="#34d399"
        ariaLabel="Escolher a hora pela maré"
        overlay={(position) =>
          shown.map((t) => (
            <div
              key={t.timeUtc}
              className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center"
              style={position(indexOf(t.timeUtc), t.heightM)}
            >
              <span className={`size-2.5 -translate-y-1/2 rounded-full border-2 border-emerald-200 ${t.isHigh ? 'bg-emerald-400' : 'bg-abyss'}`} />
              <span
                className={`absolute hidden text-[10px] font-bold whitespace-nowrap text-emerald-100/80 sm:block ${t.isHigh ? 'bottom-3' : 'top-2'}`}
              >
                {formatHour(t.timeUtc)}
              </span>
            </div>
          ))
        }
      />
    </ChartSection>
  )
}

/** Título de cada gráfico extra (maré, energia) com a linha separadora. */
export function ChartSection({ title, hint, color, children }: { title: string; hint: string; color: string; children: ReactNode }) {
  return (
    <div className="mt-3 border-t border-white/10 pt-3">
      <p className={`mb-1 flex items-center gap-2 pl-11 text-xs font-semibold tracking-wide uppercase ${color}`}>
        {title}
        <span className="hidden truncate font-normal tracking-normal text-white/40 normal-case sm:inline">{hint}</span>
      </p>
      {children}
    </div>
  )
}
