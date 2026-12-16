import { CalendarDays, Camera, MapPin, Newspaper, PencilLine, Waves, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { glass, glassFlat, overlapCover, overlapCoverSecond, ProfileBackdrop, profileGrid } from './ProfileBackdrop'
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
  { id: 'publicacoes', label: 'Posts', icon: Newspaper, empty: 'Nenhuma publicação ainda.' },
]

const memberSince = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })


/**
 * Perfil: a foto da onda aparece nítida no topo (capa) e se dissolve num fundo borrado
 * da mesma foto, com o conteúdo em cartões de vidro.
 */
export function ProfileView({ profile, isOwner, actions }: { profile: Profile; isOwner: boolean; actions?: ReactNode }) {
  const [tab, setTab] = useState<Tab>('sessoes')
  const activeTab = TABS.find((t) => t.id === tab)!

  return (
    <main className="relative isolate min-h-full overflow-hidden">
      <ProfileBackdrop />

      <div className={profileGrid}>
        <aside className={`${overlapCover} lg:rounded-3xl lg:border lg:border-white/15 lg:bg-white/[0.07] lg:p-5 lg:backdrop-blur-md`}>
          <div className="flex items-end justify-between gap-3">
            {isOwner ? (
              <Link to="/perfil/editar" aria-label="Trocar foto de perfil" className="group relative rounded-full">
                <Avatar name={profile.displayName} url={profile.avatarUrl} size={96} />
                <span className="absolute right-0.5 bottom-0.5 grid size-7 place-items-center rounded-full border-2 border-abyss bg-sky-500 text-white shadow-lg transition group-hover:scale-110">
                  <Camera className="size-3.5" />
                </span>
              </Link>
            ) : (
              <Avatar name={profile.displayName} url={profile.avatarUrl} size={96} />
            )}

            {/* No celular os botões ficam ao lado da foto; no computador, abaixo da bio. */}
            <div className="flex gap-2 pb-1 lg:hidden">
              <ProfileButtons isOwner={isOwner} actions={actions} />
            </div>
          </div>

          <h1 className="mt-3 text-2xl font-bold tracking-tight">{profile.displayName}</h1>
          <p className="text-sm font-semibold text-swell">@{profile.username}</p>
          {profile.bio ? (
            <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-white/90">{profile.bio}</p>
          ) : (
            isOwner && <p className="mt-3 text-sm text-white/50 italic">Conte um pouco sobre você e o seu surf em "Editar perfil".</p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-xs text-white/55">
            <CalendarDays className="size-3.5" />
            No SurfCompany desde {memberSince.format(new Date(profile.memberSinceUtc))}
          </p>

          <div className="mt-4 hidden gap-2 lg:flex [&>*]:flex-1 [&>*]:justify-center">
            <ProfileButtons isOwner={isOwner} actions={actions} />
          </div>

          {/* Estatísticas: os números chegam com o registro de sessões */}
          <dl className="mt-4 grid grid-cols-3 gap-3 lg:gap-2">
            {['Sessões', 'Praias', 'Publicações'].map((label) => (
              <div key={label} className={`rounded-2xl px-2 py-3 text-center lg:bg-white/[0.05] ${glassFlat}`}>
                <dd className="text-2xl font-bold text-white/45" title="Disponível quando o registro de sessões estiver pronto">
                  —
                </dd>
                <dt className="mt-1 text-xs text-white/60">{label}</dt>
              </div>
            ))}
          </dl>
        </aside>

        {/* No computador, sobe junto com o cartão da esquerda: as duas colunas começam na mesma altura. */}
        <section className={`${overlapCoverSecond} lg:flex lg:flex-col`}>
          {/* Abas */}
          <div role="tablist" className={`mt-4 flex gap-1 rounded-2xl p-1 lg:mt-0 ${glass}`}>
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition ${
                  tab === id ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/30' : 'text-white/60 hover:text-white'
                }`}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            className={`mt-4 flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center lg:flex-1 ${glass}`}
          >
            <activeTab.icon className="size-8 text-swell/70" />
            <p className="mt-3 text-sm text-white/70">{activeTab.empty}</p>
            {isOwner && tab === 'sessoes' && <p className="mt-1 text-xs text-white/45">O registro de sessões chega em breve.</p>}
          </div>
        </section>
      </div>
    </main>
  )
}

function ProfileButtons({ isOwner, actions }: { isOwner: boolean; actions?: ReactNode }) {
  return (
    <>
      {isOwner && (
        <Link
          to="/perfil/editar"
          className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold hover:bg-white/15 ${glass}`}
        >
          <PencilLine className="size-4" />
          Editar perfil
        </Link>
      )}
      {actions}
    </>
  )
}
