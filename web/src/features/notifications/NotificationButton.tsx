import { Bell } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../auth/authContext'
import { useUnreadCount } from './notificationsApi'

/**
 * Botão dos avisos: redondo, pequeno, com o anel azul brilhando (mesmo estilo do botão do mapa no menu de baixo).
 * Com aviso novo, o sino balança de leve e o número aparece numa bolinha branca. Só aparece para quem está logado.
 */
export function NotificationButton({ className = '' }: { className?: string }) {
  const { state } = useAuth()
  const count = useUnreadCount()
  if (state.status !== 'authenticated') return null

  return (
    <Link
      to="/notificacoes"
      aria-label={count ? `Notificações: ${count} ${count === 1 ? 'nova' : 'novas'}` : 'Notificações'}
      className={`notif-ring relative grid size-10 shrink-0 place-items-center rounded-full ${count ? 'has-new' : ''} ${className}`}
    >
      <Bell className="notif-bell size-[19px]" strokeWidth={1.9} />
      {count > 0 && (
        <span className="absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-white px-1 text-[10.5px] font-extrabold text-sky-700 tabular-nums shadow-[0_0_8px_rgb(255_255_255/0.7)]">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
