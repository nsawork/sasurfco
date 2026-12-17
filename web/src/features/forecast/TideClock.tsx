interface Props {
  /** 0° = cheia (topo), 180° = seca (embaixo); null = sem dado de maré. */
  angle: number | null
  size?: number
}

/** "Relógio de maré": o ponteiro verde-água mostra em que parte do ciclo entre cheia e seca estamos. */
export function TideClock({ angle, size = 86 }: Props) {
  const r = size / 2

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label="Relógio de maré">
      <circle cx={r} cy={r} r={r - 1.5} fill="rgb(4 18 31 / 0.55)" stroke="rgb(167 243 208 / 0.35)" strokeWidth={1.5} />
      {/* Metade de baixo mais escura: lá a maré está seca */}
      <path d={`M${r - (r - 6)} ${r} A${r - 6} ${r - 6} 0 0 0 ${r + (r - 6)} ${r} Z`} fill="rgb(255 255 255 / 0.04)" />
      <text x={r} y={15} textAnchor="middle" fontSize={8} fontWeight={800} fill="#a7f3d0" letterSpacing={0.5}>
        CHEIA
      </text>
      <text x={r} y={size - 8} textAnchor="middle" fontSize={8} fontWeight={800} fill="rgb(255 255 255 / 0.5)" letterSpacing={0.5}>
        SECA
      </text>
      {angle != null && (
        <g transform={`rotate(${angle.toFixed(1)} ${r} ${r})`}>
          <line x1={r} y1={r} x2={r} y2={20} stroke="#34d399" strokeWidth={3.5} strokeLinecap="round" />
        </g>
      )}
      <circle cx={r} cy={r} r={3.5} fill="#fff" />
    </svg>
  )
}
