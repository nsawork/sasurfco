import type { ForecastHour } from './forecastApi'
import { formatNumber } from './forecastFormat'
import { LineChart } from './LineChart'
import { ChartSection } from './TideChart'

interface Props {
  hours: ForecastHour[]
  selected: number
  onSelect(index: number): void
}

/** Régua da energia: de 1000 em 1000 J/m² (2000 em 2000 nos dias muito grandes), sempre do zero até pelo menos 2000. */
function energyScale(max: number) {
  const step = max > 6000 ? 2000 : 1000
  const top = Math.max(2000, Math.ceil(max / step) * step)
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) }
}

/** Energia das ondas (J/m²) ao longo dos dias, na mesma linha do tempo dos outros gráficos. */
export function EnergyChart({ hours, selected, onSelect }: Props) {
  const values = hours.map((h) => h.energyJm2)
  const known = values.filter((v): v is number => v != null)
  if (known.length < 2) return null

  const { top, ticks } = energyScale(Math.max(...known))

  return (
    <ChartSection title="Energia" hint="joules por m² de mar · quanto mais, mais força a onda tem" color="text-violet-200/85">
      <LineChart
        values={values}
        selected={selected}
        onSelect={onSelect}
        ticks={ticks}
        low={0}
        high={top}
        strongTick={0}
        formatTick={(t) => formatNumber(t, 0)}
        stroke="#c4b5fd"
        fill="#8b5cf6"
        ariaLabel="Escolher a hora pela energia"
        formatValue={(v) => `${formatNumber(v, 0)} J/m²`}
      />
    </ChartSection>
  )
}
