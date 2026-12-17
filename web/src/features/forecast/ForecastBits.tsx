import { ArrowUp } from 'lucide-react'

/**
 * Seta que aponta para ONDE a onda/o vento vai. A direção dos dados é de onde VEM
 * (padrão da meteorologia), então a seta gira 180° a mais.
 */
export function DirectionArrow({ degrees, className = 'size-4' }: { degrees: number | null; className?: string }) {
  if (degrees == null) return null
  return (
    <ArrowUp
      aria-hidden="true"
      className={`${className} shrink-0 transition-transform`}
      style={{ transform: `rotate(${degrees + 180}deg)` }}
    />
  )
}

