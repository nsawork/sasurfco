import { CalendarDays, Camera, MapPin, Newspaper, PencilLine, Waves, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { PhotoShell } from '../../components/PhotoShell'
import { Avatar } from '../../components/ui'
import { glass, glassFlat, overlapCover, overlapCoverSecond, ProfileBackdrop, profileGrid } from './ProfileBackdrop'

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

interface ViewProps {
  profile: Profile
  isOwner: boolean
  actions?: ReactNode
}

/**
 * Perfil.
 * Celular: capa da onda que se dissolve num fundo borrado, conteúdo em cartões de vidro.
 * Computador: o mesmo fundo do login, com o perfil no painel da direita
 * e as sessões em cartões sobre a foto.
 */
export function ProfileView(props: ViewProps) {
  const [tab, setTab] = useState<Tab>('sessoes')

  return (
    <div className="page-in relative isolate min-h-full overflow-hidden">
      <main className="lg:hidden">
        <MobileLayout {...props} tab={tab} onTab={setTab} />
      </main>
      <div className="hidden min-h-full lg:block">
        <DesktopLayout {...props} tab={tab} onTab={setTab} />
      </div>
    </div>
  )
}

interface LayoutProps extends ViewProps {
  tab: Tab
  onTab(tab: Tab): void
}

function MobileLayout({ profile, isOwner, actions, tab, onTab }: LayoutProps) {
  return (
    <>
      <ProfileBackdrop />
      <div className={profileGrid}>
        <div className={overlapCover}>
          <div className="flex items-end justify-between gap-3">
            <ProfileAvatar profile={profile} isOwner={isOwner} size={96} />
            <div className="flex gap-2 pb-1">
              <ProfileButtons isOwner={isOwner} actions={actions} />
            </div>
          </div>
          <Identity profile={profile} isOwner={isOwner} />
          <Stats className="mt-4" />
        </div>
        <div className={overlapCoverSecond}>
          <TabsPanel isOwner={isOwner} tab={tab} onTab={onTab} className="mt-4" />
        </div>
      </div>
    </>
  )
}

/**
 * Computador: o mesmo fundo do login (PhotoShell). O perfil fica no painel da direita, no lugar
 * do formulário de entrar, e as sessões aparecem em cartões de vidro sobre a parte de baixo da foto.
 */
function DesktopLayout({ profile, isOwner, actions, tab, onTab }: LayoutProps) {
  return (
    <PhotoShell withNav overPhoto={<SessionsOverPhoto isOwner={isOwner} tab={tab} onTab={onTab} />}>
      <ProfileAvatar profile={profile} isOwner={isOwner} size={96} neon />
      <Identity profile={profile} isOwner={isOwner} large />
      <Stats className="mt-6" />
      <div className="mt-4 flex gap-2 [&>*]:flex-1 [&>*]:justify-center">
        <ProfileButtons isOwner={isOwner} actions={actions} />
      </div>
    </PhotoShell>
  )
}

/** Abas e cartões de sessões sobre a foto (computador). */
function SessionsOverPhoto({ isOwner, tab, onTab }: { isOwner: boolean; tab: Tab; onTab(tab: Tab): void }) {
  const activeTab = TABS.find((t) => t.id === tab)!
  const card = 'rounded-3xl border border-white/15 bg-abyss/55 backdrop-blur-md'
  return (
    <div>
      <TabButtons tab={tab} onTab={onTab} className={`inline-flex w-[26rem] max-w-full ${card} rounded-2xl`} />
      <div className="mt-3 grid grid-cols-3 gap-4">
        <div role="tabpanel" className={`flex h-40 flex-col items-center justify-center px-4 text-center ${card}`}>
          <activeTab.icon className="size-7 text-swell/80" />
          <p className="mt-2 text-sm text-white/75">{activeTab.empty}</p>
          {isOwner && tab === 'sessoes' && <p className="mt-0.5 text-xs text-white/45">Em breve.</p>}
        </div>
        {/* Lugares das próximas sessões */}
        <div aria-hidden="true" className="h-40 rounded-3xl border border-dashed border-white/15 bg-abyss/20" />
        <div aria-hidden="true" className="h-40 rounded-3xl border border-dashed border-white/10 bg-abyss/10" />
      </div>
    </div>
  )
}

function ProfileAvatar({ profile, isOwner, size, neon }: { profile: Profile; isOwner: boolean; size: number; neon?: boolean }) {
  const avatar = (
    <span className={`inline-block rounded-full align-top ${neon ? 'shadow-[0_0_28px_rgb(56_189_248/0.6)] [outline:2px_solid_rgb(56_189_248)] [outline-offset:3px]' : ''}`}>
      <Avatar name={profile.displayName} url={profile.avatarUrl} size={size} />
    </span>
  )
  if (!isOwner) return avatar

  return (
    <Link to="/perfil/editar" aria-label="Trocar foto de perfil" className="group relative inline-block rounded-full">
      {avatar}
      <span className="absolute right-0.5 bottom-0.5 grid size-7 place-items-center rounded-full border-2 border-abyss bg-sky-500 text-white shadow-lg transition group-hover:scale-110">
        <Camera className="size-3.5" />
      </span>
    </Link>
  )
}

function Identity({ profile, isOwner, large }: { profile: Profile; isOwner: boolean; large?: boolean }) {
  return (
    <>
      <h1 className={`font-bold tracking-tight ${large ? 'mt-4 text-3xl' : 'mt-3 text-2xl'}`}>{profile.displayName}</h1>
      <p className="text-sm font-semibold text-swell">@{profile.username}</p>
      {profile.bio ? (
        <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-white/90">{profile.bio}</p>
      ) : (
        isOwner && <p className="mt-2 text-sm text-white/50 italic">Conte um pouco sobre você e o seu surf em "Editar perfil".</p>
      )}
      <p className="mt-2 flex items-center gap-1.5 text-xs text-white/55">
        <CalendarDays className="size-3.5" />
        No SaSurf Co. desde {memberSince.format(new Date(profile.memberSinceUtc))}
      </p>
    </>
  )
}

/** Estatísticas: os números chegam com o registro de sessões. */
function Stats({ className = '' }: { className?: string }) {
  return (
    <dl className={`grid grid-cols-3 gap-2 ${className}`}>
      {['Sessões', 'Praias', 'Publicações'].map((label) => (
        <div key={label} className={`rounded-2xl px-2 py-3 text-center ${glassFlat}`}>
          <dd className="text-2xl font-bold text-white/45" title="Disponível quando o registro de sessões estiver pronto">
            —
          </dd>
          <dt className="mt-1 text-xs text-white/60">{label}</dt>
        </div>
      ))}
    </dl>
  )
}

function TabButtons({ tab, onTab, className = '' }: { tab: Tab; onTab(tab: Tab): void; className?: string }) {
  return (
    <div role="tablist" className={`flex gap-1 p-1 ${className}`}>
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          role="tab"
          type="button"
          aria-selected={tab === id}
          onClick={() => onTab(id)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition ${
            tab === id ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/30' : 'text-white/60 hover:text-white'
          }`}
        >
          <Icon className="size-4" />
          {label}
        </button>
      ))}
    </div>
  )
}

function TabsPanel({ isOwner, tab, onTab, className = '' }: { isOwner: boolean; tab: Tab; onTab(tab: Tab): void; className?: string }) {
  const activeTab = TABS.find((t) => t.id === tab)!
  return (
    <div className={`flex flex-col ${className}`}>
      <TabButtons tab={tab} onTab={onTab} className={`rounded-2xl ${glass}`} />

      <div
        role="tabpanel"
        className={`mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl px-6 py-10 text-center ${glass}`}
      >
        <activeTab.icon className="size-8 text-swell/70" />
        <p className="mt-3 text-sm text-white/70">{activeTab.empty}</p>
        {isOwner && tab === 'sessoes' && <p className="mt-1 text-xs text-white/45">O registro de sessões chega em breve.</p>}
      </div>
    </div>
  )
}

function ProfileButtons({ isOwner, actions }: { isOwner: boolean; actions?: ReactNode }) {
  return (
    <>
      {isOwner && (
        <Link
          to="/perfil/editar"
          className="flex items-center gap-1.5 rounded-full bg-linear-to-r from-sky-400 to-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 hover:from-sky-300 hover:to-sky-400"
        >
          <PencilLine className="size-4" />
          Editar perfil
        </Link>
      )}
      {actions}
    </>
  )
}
