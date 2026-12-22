import { Lock, Star } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'

/**
 * Estrela de favorito para quem não entrou na conta: mostra um cadeado e, ao tocar, abre o login.
 * Depois de entrar, a pessoa volta para a mesma tela (e o mesmo pico, que vai no ?spot).
 * Recebe as mesmas classes da estrela normal de cada tela, para ficar do mesmo tamanho e no mesmo lugar.
 */
export function LockedFavoriteButton({ className, starClassName }: { className: string; starClassName: string }) {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <button
      type="button"
      onClick={() => navigate('/entrar', { state: { from: location.pathname + location.search } })}
      aria-label="Entre na sua conta para favoritar"
      title="Entre na sua conta para favoritar"
      // O cadeado fica no canto do botão: ele precisa ser "relative" (ou já vir "absolute" da tela).
      className={className.includes('absolute') ? className : `relative ${className}`}
    >
      <Star className={`${starClassName} text-white/45`} />
      <span className="absolute right-0.5 bottom-0.5 grid size-3.5 place-items-center rounded-full bg-abyss ring-1 ring-white/25">
        <Lock className="size-2 text-white/85" strokeWidth={3} />
      </span>
    </button>
  )
}
