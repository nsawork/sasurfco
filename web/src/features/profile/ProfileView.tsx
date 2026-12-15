import { CalendarDays, MapPin, Newspaper, PencilLine, Waves, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/ui'

/** Espelha o ProfileDto da API. */
export interface Profile {
  username: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  memberSinceUtc: string
}

type Tab = 'sessoes' | 'praias' | 'publicacoes'

const TABS: { id: Tab; label: string; icon: LucideIcon; empty: string }[] = [
  { id: 'sessoes', label: 'Sessões', icon: Waves, empty: 'Nenhuma sessão registrada ainda.' },
  { id: 'praias', label: 'Praias', icon: MapPin, empty: 'As praias aparecem aqui conforme as sessões forem registradas.' },
  { id: 'publicacoes', label: 'Publicações', icon: Newspaper, empty: 'Nenhuma publicação ainda.' },
]

const memberSince = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

export function ProfileView({ profile, isOwner, actions }: { profile: Profile; isOwner: boolean; actions?: ReactNode }) {
  const [tab, setTab] = useState<Tab>('sessoes')
  const activeTab = TABS.find((t) => t.id === tab)!

  return (
    <main className="mx-auto min-h-full max-w-2xl pb-32">
      {/* Capa: oceano em degradê com linhas de ondulação */}
      <div className="relative h-40 overflow-hidden bg-linear-to-br from-ocean via-tide to-deep sm:h-48 sm:rounded-b-3xl">
        <svg aria-hidden="true" viewBox="0 0 400 160" preserveAspectRatio="none" className="absolute inset-0 size-full opacity-25">
          {[30, 60, 90, 120].map((y) => (
            <path key={y} d={`M0 ${y} C 60 ${y - 18} 120 ${y + 18} 200 ${y} S 340 ${y - 18} 400 ${y}`} fill="none" stroke="#e0f2fe" strokeWidth="1.5" />
          ))}
        </svg>
      </div>

      <section className="px-5">
        <div className="relative z-10 -mt-12 flex items-end justify-between gap-3">
          <Avatar name={profile.displayName} url={profile.avatarUrl} size={104} />
          <div className="flex gap-2 pb-1">
            {isOwner && (
              <Link
                to="/perfil/editar"
                className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10"
              >
                <PencilLine className="size-4" />
                Editar perfil
              </Link>
            )}
            {actions}
          </div>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight">{profile.displayName}</h1>
        <p className="text-sm text-swell">@{profile.username}</p>
        {profile.bio ? (
          <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-white/85">{profile.bio}</p>
        ) : (
          isOwner && <p className="mt-3 text-sm text-white/45 italic">Conte um pouco sobre você e o seu surf em "Editar perfil".</p>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-xs text-white/50">
          <CalendarDays className="size-3.5" />
          No SurfCompany desde {memberSince.format(new Date(profile.memberSinceUtc))}
        </p>

        {/* Estatísticas: os números chegam com o registro de sessões */}
        <dl className="mt-6 grid grid-cols-3 gap-3">
          {['Sessões', 'Praias', 'Publicações'].map((label) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-deep/70 px-3 py-4 text-center">
              <dt className="text-xs text-white/55">{label}</dt>
              <dd className="mt-1 text-2xl font-bold text-white/40" title="Disponível quando o registro de sessões estiver pronto">
                —
              </dd>
            </div>
          ))}
        </dl>

        {/* Abas */}
        <div role="tablist" className="mt-6 flex gap-1 rounded-2xl bg-deep/70 p-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition ${
                tab === id ? 'bg-ocean text-white' : 'text-white/55 hover:text-white'
              }`}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>

        <div role="tabpanel" className="mt-4 rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center">
          <activeTab.icon className="mx-auto size-8 text-swell/60" />
          <p className="mt-3 text-sm text-white/60">{activeTab.empty}</p>
          {isOwner && tab === 'sessoes' && <p className="mt-1 text-xs text-white/40">O registro de sessões chega em breve.</p>}
        </div>
      </section>
    </main>
  )
}
