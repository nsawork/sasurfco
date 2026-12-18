/** Aro de bússola decorativo que gira bem devagar atrás do título das telas de entrar/cadastro. */
export function AuthCompass({ size = 230 }: { size?: number }) {
  const r = size / 2
  const letters = [
    { label: 'N', deg: 0 },
    { label: 'L', deg: 90 },
    { label: 'S', deg: 180 },
    { label: 'O', deg: 270 },
  ]

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="compass-spin pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
    >
      <circle cx={r} cy={r} r={r - 2} fill="none" stroke="rgb(125 211 252 / 0.35)" />
      {/* Risquinhos a cada 5°, maiores a cada 45° */}
      {Array.from({ length: 72 }, (_, i) => (
        <line
          key={i}
          x1={r}
          y1={3}
          x2={r}
          y2={i % 9 === 0 ? 12 : 7}
          stroke={`rgb(125 211 252 / ${i % 9 === 0 ? 0.6 : 0.25})`}
          transform={`rotate(${i * 5} ${r} ${r})`}
        />
      ))}
      {letters.map(({ label, deg }) => (
        <text
          key={label}
          x={r + Math.sin((deg * Math.PI) / 180) * (r - 24)}
          y={r - Math.cos((deg * Math.PI) / 180) * (r - 24) + 5}
          textAnchor="middle"
          fontSize={14}
          fontWeight={800}
          fill="rgb(255 255 255 / 0.35)"
        >
          {label}
        </text>
      ))}
    </svg>
  )
}
