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

/** Crédito exigido pela licença dos dados (CC BY 4.0). */
export function ForecastCredit({ source, className = '' }: { source: string | null; className?: string }) {
  return (
    <p className={`text-[10px] leading-snug text-white/35 ${className}`}>
      Previsão:{' '}
      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-white/70 hover:underline">
        {source ?? 'Open-Meteo.com'}
      </a>{' '}
      (
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="hover:text-white/70">
        CC BY 4.0
      </a>
      )
    </p>
  )
}
