import { ArrowUp } from 'lucide-react'
import { Link } from 'react-router'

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

/**
 * Link discreto para a página de créditos. As licenças (Open-Meteo CC BY 4.0, imagens da Esri)
 * exigem que o crédito esteja acessível no app: ele fica em /creditos em vez de ocupar a tela.
 */
export function SourcesLink({ className = '' }: { className?: string }) {
  return (
    <Link to="/creditos" className={`text-[11px] text-white/35 underline-offset-2 hover:text-white/70 hover:underline ${className}`}>
      Fontes
    </Link>
  )
}
