interface Props {
  /** De onde vem a ondulação (graus). */
  swellFromDeg: number | null
  /** De onde vem o vento (graus). */
  windFromDeg: number | null
  size?: number
}

/**
 * Bússola com duas setas: turquesa = swell, laranja = vento, nas mesmas cores do mapa.
 * As setas apontam para ONDE a ondulação e o vento vão (por isso +180° sobre o "de onde vem").
 */
export function Compass({ swellFromDeg, windFromDeg, size = 92 }: Props) {
  const r = size / 2
  const letters = [
    { label: 'N', deg: 0 },
    { label: 'L', deg: 90 },
    { label: 'S', deg: 180 },
    { label: 'O', deg: 270 },
  ]

  const ray = (from: number, color: string, length: number, width: number) => (
    <g transform={`rotate(${from + 180} ${r} ${r})`}>
      <line x1={r} y1={r + length * 0.35} x2={r} y2={r - length} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path
        d={`M${r - 5} ${r - length + 7} L${r} ${r - length} L${r + 5} ${r - length + 7}`}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  )

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label="Direção do swell e do vento">
      <circle cx={r} cy={r} r={r - 1.5} fill="rgb(4 18 31 / 0.55)" stroke="rgb(255 255 255 / 0.16)" />
      <circle cx={r} cy={r} r={r - 17} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeDasharray="2 4" />
      {letters.map(({ label, deg }) => (
        <text
          key={label}
          x={r + Math.sin((deg * Math.PI) / 180) * (r - 9)}
          y={r - Math.cos((deg * Math.PI) / 180) * (r - 9) + 3.5}
          textAnchor="middle"
          fontSize={9}
          fontWeight={700}
          fill="rgb(255 255 255 / 0.45)"
        >
          {label}
        </text>
      ))}
      {swellFromDeg != null && ray(swellFromDeg, '#67e8f9', r - 18, 3.2)}
      {windFromDeg != null && ray(windFromDeg, '#fdba74', r - 25, 2.8)}
      <circle cx={r} cy={r} r={3.5} fill="#fff" />
    </svg>
  )
}
