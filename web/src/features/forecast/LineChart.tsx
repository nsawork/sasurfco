import { useId, useState, type PointerEvent, type ReactNode } from 'react'
import { useMediaQuery } from '../../lib/useMediaQuery'

const W = 1000
const H = 100
/** Espaço no topo (para textos como os horários da maré) e embaixo do traço. */
const TOP_GAP = 26
const BOTTOM_GAP = 8

export interface ChartPoint {
  left: string
  top: string
}

interface Props {
  /** Um valor por hora (null = sem dado), na mesma ordem das horas do gráfico das ondas. */
  values: (number | null)[]
  selected: number
  onSelect(index: number): void
  /** Régua: valores das linhas-guia; low/high = base e topo do gráfico. */
  ticks: number[]
  low: number
  high: number
  formatTick(value: number): string
  /** Linha-guia mais forte (ex.: 0 m na maré). */
  strongTick?: number
  stroke: string
  fill: string
  ariaLabel: string
  /** Enfeites por cima (ex.: cheias e secas). position(i, v) devolve onde fica o índice i (pode ser fracionado) e o valor v. */
  overlay?(position: (index: number, value: number) => ChartPoint): ReactNode
  /** Se vier, mostra um balãozinho com o valor da hora escolhida em cima do ponto (ex.: "465 J/m²"). */
  formatValue?(value: number): string
}

/**
 * Gráfico de linha com régua à esquerda. Passar o dedo/mouse escolhe a hora, igual ao gráfico das ondas,
 * e a hora escolhida aparece como uma linha vertical: assim todos os gráficos andam juntos.
 */
export function LineChart({ values, selected, onSelect, ticks, low, high, formatTick, strongTick, stroke, fill, ariaLabel, overlay, formatValue }: Props) {
  const gradientId = useId()
  // O balãozinho do valor: no computador aparece com o mouse em cima (ou com o gráfico em foco pelo teclado);
  // em tela de toque (celular) fica sempre à vista, porque lá não existe "passar o mouse".
  const [hovering, setHovering] = useState(false)
  const touchScreen = useMediaQuery('(hover: none)')
  const last = Math.max(1, values.length - 1)
  const x = (i: number) => (i / last) * W
  const y = (v: number) => H - BOTTOM_GAP - ((v - low) / (high - low)) * (H - TOP_GAP - BOTTOM_GAP)

  const line = values
    .map((v, i, all) => (v == null ? '' : `${i === 0 || all[i - 1] == null ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`))
    .join(' ')
  const sx = x(selected)
  const position = (i: number, v: number) => ({ left: `${(x(i) / W) * 100}%`, top: `${(y(v) / H) * 100}%` })

  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    onSelect(Math.round(ratio * last))
  }

  return (
    <div className="flex gap-2">
      {/* Régua */}
      <div className="relative h-28 w-9 shrink-0" aria-hidden="true">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-0 -translate-y-1/2 text-[10px] font-semibold whitespace-nowrap text-white/50 tabular-nums"
            style={{ top: `${(y(t) / H) * 100}%` }}
          >
            {formatTick(t)}
          </span>
        ))}
      </div>

      <div
        className="relative h-28 min-w-0 flex-1 touch-pan-y select-none"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        onFocus={() => setHovering(true)}
        onBlur={() => setHovering(false)}
        role="slider"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={selected}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSelect(Math.min(last, selected + 1))
          if (e.key === 'ArrowLeft') onSelect(Math.max(0, selected - 1))
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={fill} stopOpacity="0.32" />
              <stop offset="1" stopColor={fill} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <line
              key={t}
              x1={0}
              y1={y(t)}
              x2={W}
              y2={y(t)}
              stroke={t === strongTick ? 'rgb(255 255 255 / 0.25)' : 'rgb(255 255 255 / 0.08)'}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${gradientId})`} />
          <path d={line} fill="none" stroke={stroke} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <line x1={sx} y1={0} x2={sx} y2={H} stroke="rgb(255 255 255 / 0.35)" vectorEffect="non-scaling-stroke" />
        </svg>

        {values[selected] != null && (
          <span
            className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
            style={{ ...position(selected, values[selected]!), backgroundColor: stroke }}
          />
        )}
        {formatValue && (hovering || touchScreen) && values[selected] != null && (
          <span
            className="pointer-events-none absolute z-10 rounded-lg border bg-[#1e1b4b]/95 px-2 py-0.5 font-display text-[13px] font-semibold whitespace-nowrap tabular-nums shadow-lg shadow-black/40"
            style={{
              ...position(selected, values[selected]!),
              borderColor: stroke,
              // Fica em cima do ponto; perto das bordas encosta para dentro para não sair do gráfico.
              transform: `translate(${selected / last < 0.08 ? '-10%' : selected / last > 0.92 ? '-90%' : '-50%'}, calc(-100% - 10px))`,
            }}
          >
            {formatValue(values[selected]!)}
          </span>
        )}
        {overlay?.(position)}
      </div>
    </div>
  )
}
