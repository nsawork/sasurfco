import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'

/**
 * Postagem com cadeado para quem não entrou na conta: o conteúdo fica embaçado (a API já manda só a foto
 * borrada, sem legenda nem comentários) e por cima vai o cadeado com "Entrar". Depois do login a pessoa volta
 * para a mesma tela, já vendo tudo. `compact`: versão menor, para as miniaturas do perfil.
 */
export function LockedOverlay({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()
  const login = () => navigate('/entrar', { state: { from: location.pathname + location.search } })

  return (
    <div className="relative">
      <div aria-hidden="true" inert className="pointer-events-none blur-[10px] select-none">
        {children}
      </div>
      <button
        type="button"
        onClick={login}
        className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[26px] bg-abyss/25 px-6 text-center"
        aria-label="Entre na sua conta para ver esta sessão"
      >
        <span className={`grid place-items-center rounded-full bg-abyss/80 ring-1 ring-white/25 ${compact ? 'size-10' : 'size-16'}`}>
          <Lock className={compact ? 'size-4.5' : 'size-7'} />
        </span>
        {!compact && (
          <>
            <span className="font-display text-lg font-semibold [text-shadow:0_1px_6px_rgb(0_0_0/0.8)]">Entre para ver esta sessão</span>
            <span className="rounded-full bg-sky-500 px-5 py-2 text-sm font-bold">Entrar</span>
          </>
        )}
      </button>
    </div>
  )
}
