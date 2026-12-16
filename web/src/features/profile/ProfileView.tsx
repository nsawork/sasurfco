import { CalendarDays, Camera, MapPin, Newspaper, PencilLine, Waves, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import coverPhoto from '../../assets/login-barrel.jpg'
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

const glass = 'border border-white/15 bg-white/[0.07] backdrop-blur-md'

/**
 * Perfil: a foto da onda aparece nítida no topo (capa) e se dissolve num fundo borrado
 * da mesma foto, com o conteúdo em cartões de vidro.
 */
export function ProfileView({ profile, isOwner, actions }: { profile: Profile; isOwner: boolean; actions?: ReactNode }) {
  const [tab, setTab] = useState<Tab>('sessoes')
  const activeTab = TABS.find((t) => t.id === tab)!

  return (
    <main className="relative isolate min-h-full overflow-hidden">
      {/* Fundo: a foto borrada cobrindo a tela toda */}
      <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden">
        <img src={coverPhoto} alt="" className="size-full scale-125 object-cover blur-2xl saturate-125" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.35)_0%,rgb(4_18_31/0.7)_45%,rgb(4_18_31/0.9)_100%)]" />
      </div>

      <div className="mx-auto max-w-2xl pb-32">
        {/* Capa nítida que some no fundo borrado */}
        {/* A máscara deixa a parte de baixo da capa transparente: ela se dissolve no fundo, sem linha de corte. */}
        <div
          aria-hidden="true"
          className="relative h-64 overflow-hidden [mask-image:linear-gradient(180deg,#000_40%,transparent_100%)] sm:h-72"
        >
          <img src={coverPhoto} alt="" className="size-full object-cover object-[60%_40%]" />
        </div>

        <section className="px-5">
          <div className="relative z-10 -mt-24 flex items-end justify-between gap-3">
            {isOwner ? (
              <Link to="/perfil/editar" aria-label="Trocar foto de perfil" className="group relative rounded-full">
                <Avatar name={profile.displayName} url={profile.avatarUrl} size={104} />
                <span className="absolute right-1 bottom-1 grid size-8 place-items-center rounded-full border-2 border-abyss bg-sky-500 text-white shadow-lg transition group-hover:scale-110">
                  <Camera className="size-4" />
                </span>
              </Link>
            ) : (
              <Avatar name={profile.displayName} url={profile.avatarUrl} size={104} />
            )}

            <div className="flex gap-2 pb-1">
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
            </div>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight">{profile.displayName}</h1>
          <p className="text-sm font-semibold text-swell">@{profile.username}</p>
          {profile.bio ? (
            <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line text-white/90">{profile.bio}</p>
          ) : (
            isOwner && <p className="mt-3 text-sm text-white/50 italic">Conte um pouco sobre você e o seu surf em "Editar perfil".</p>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-white/55">
            <CalendarDays className="size-3.5" />
            No SurfCompany desde {memberSince.format(new Date(profile.memberSinceUtc))}
          </p>

          {/* Estatísticas: os números chegam com o registro de sessões */}
          <dl className="mt-6 grid grid-cols-3 gap-3">
            {['Sessões', 'Praias', 'Publicações'].map((label) => (
              <div key={label} className={`rounded-2xl px-3 py-4 text-center ${glass}`}>
                <dd className="text-2xl font-bold text-white/45" title="Disponível quando o registro de sessões estiver pronto">
                  —
                </dd>
                <dt className="mt-1 text-xs text-white/60">{label}</dt>
              </div>
            ))}
          </dl>

          {/* Abas */}
          <div role="tablist" className={`mt-5 flex gap-1 rounded-2xl p-1 ${glass}`}>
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

          <div role="tabpanel" className={`mt-4 rounded-2xl px-6 py-12 text-center ${glass}`}>
            <activeTab.icon className="mx-auto size-8 text-swell/70" />
            <p className="mt-3 text-sm text-white/70">{activeTab.empty}</p>
            {isOwner && tab === 'sessoes' && <p className="mt-1 text-xs text-white/45">O registro de sessões chega em breve.</p>}
          </div>
        </section>
      </div>
    </main>
  )
}
