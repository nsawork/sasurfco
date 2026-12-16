import { Map, MapPin, Newspaper, UserRound, Waves, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'

interface Item {
  to: string
  label: string
  icon: LucideIcon
}

// Ondas · Picos · [Mapa] · Feed · Perfil — o Mapa fica no centro, em destaque.
const LEFT: Item[] = [
  { to: '/ondas', label: 'Ondas', icon: Waves },
  { to: '/picos', label: 'Picos', icon: MapPin },
]
const RIGHT: Item[] = [
  { to: '/feed', label: 'Feed', icon: Newspaper },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]

function SideLink({ to, label, icon: Icon }: Item) {
  return (
    <li className="flex-1">
      <NavLink
        to={to}
        className={({ isActive }) =>
          `flex flex-col items-center gap-1 py-2 text-[11px] font-semibold transition-colors ${
            isActive ? 'nav-active text-swell' : 'text-white/55 hover:text-white'
          }`
        }
      >
        <Icon className="size-[22px]" strokeWidth={1.8} />
        {label}
      </NavLink>
    </li>
  )
}

/** Menu de baixo: ícones neon e o Mapa no centro, dentro de um anel azul que "respira". */
export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <ul className="flex transform-gpu items-center justify-between rounded-3xl border border-swell/20 bg-linear-to-b from-deep/70 to-abyss/95 px-3 py-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl">
        {LEFT.map((item) => (
          <SideLink key={item.to} {...item} />
        ))}

        <li className="flex flex-1 justify-center">
          <NavLink
            to="/"
            end
            aria-label="Mapa"
            className={({ isActive }) => `nav-ring -mt-9 grid size-[60px] place-items-center rounded-full ${isActive ? 'is-active' : ''}`}
          >
            <Map className="size-6" strokeWidth={1.9} />
          </NavLink>
        </li>

        {RIGHT.map((item) => (
          <SideLink key={item.to} {...item} />
        ))}
      </ul>
    </nav>
  )
}
