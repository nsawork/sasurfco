import { Map, MapPin, Newspaper, UserRound, Waves, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'

const ITEMS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/ondas', label: 'Ondas', icon: Waves },
  { to: '/', label: 'Mapa', icon: Map },
  { to: '/picos', label: 'Picos', icon: MapPin },
  { to: '/feed', label: 'Feed', icon: Newspaper },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]

export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <ul className="glass flex items-center justify-between rounded-[28px] p-1.5 shadow-2xl shadow-black/40">
        {ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 rounded-[22px] py-2.5 text-[11px] font-semibold transition-colors ${
                  isActive ? 'bg-abyss/90 text-white' : 'text-white/60 hover:text-white'
                }`
              }
            >
              <Icon className="size-5" strokeWidth={1.8} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
