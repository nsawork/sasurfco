import { BarChart3, CalendarDays, ChevronRight, Camera, MapPin, PencilLine, Plus, UserPlus, Waves, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { PhotoShell } from '../../components/PhotoShell'
import { Avatar } from '../../components/ui'
import { NotificationButton } from '../notifications/NotificationButton'
import { glass, glassFlat, overlapCover, overlapCoverSecond, ProfileBackdrop, profileGrid } from './ProfileBackdrop'
import { FriendRequests, RelationshipButtons, FavoriteSpots, SessionStrip } from './ProfileSocial'
import { useProfileData, type UserStats } from './useProfileData'

/** Espelha o ProfileDto da API. */
export interface Profile {
  username: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  memberSinceUtc: string
}

type Tab = 'sessoes' | 'praias' | 'pedidos'

const memberSince = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

interface ViewProps {
  profile: Profile
  isOwner: boolean
  actions?: ReactNode
}

/**
 * Perfil.
 * Celular: capa da onda que se dissolve no fundo, conteúdo em cartões de vidro.
 * Computador: o mesmo fundo do login, com o perfil no painel da direita e as sessões em cartões sobre a foto.
 */
export function ProfileView(props: ViewProps) {
  const [tab, setTab] = useState<Tab>('sessoes')
  const profileData = useProfileData(props.profile.username, props.isOwner)
  const shared = { ...props, ...profileData, tab, onTab: setTab }

  return (
    <div className="page-in relative isolate min-h-full overflow-hidden">
      {/* Avisos: no canto de cima, sobre a foto (só no meu perfil). */}
      {props.isOwner && (
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-5 z-30 lg:top-7 lg:right-10">
          <NotificationButton />
        </div>
      )}
      <main className="lg:hidden">
        <MobileLayout {...shared} />
      </main>
      <div className="hidden min-h-full lg:block">
        <DesktopLayout {...shared} />
      </div>
    </div>
  )
}

interface LayoutProps extends ViewProps, ReturnType<typeof useProfileData> {
  tab: Tab
  onTab(tab: Tab): void
}

function MobileLayout(props: LayoutProps) {
  const { profile, isOwner, data } = props
  return (
    <>
      <ProfileBackdrop />
      <div className={profileGrid}>
        <div className={overlapCover}>
          <div className="flex items-end justify-between gap-3">
            <ProfileAvatar profile={profile} isOwner={isOwner} size={96} />
            <div className="flex flex-wrap justify-end gap-2 pb-1">
              <ProfileButtons {...props} />
            </div>
          </div>
          <Identity profile={profile} isOwner={isOwner} />
          <Stats stats={data?.stats ?? null} className="mt-4" />
          <SummaryLink profile={profile} isOwner={isOwner} />
        </div>
        <div className={overlapCoverSecond}>
          <TabButtons {...props} className={`mt-4 rounded-2xl ${glass}`} />
          <div role="tabpanel" className={stripOnly(props) ? 'mt-4' : `mt-4 transform-gpu rounded-2xl p-3 ${glass}`}>
            <TabContent {...props} />
          </div>
        </div>
      </div>
    </>
  )
}

/**
 * Computador: o mesmo fundo do login (PhotoShell). O perfil fica no painel da direita, no lugar
 * do formulário de entrar, e as sessões aparecem em cartões sobre a parte de baixo da foto.
 */
function DesktopLayout(props: LayoutProps) {
  const { profile, isOwner, data } = props
  const card = 'rounded-3xl border border-white/15 bg-abyss/55 backdrop-blur-md'
  return (
    <PhotoShell
      withNav
      mapButton
      overPhoto={
        <div>
          <TabButtons {...props} className={`inline-flex w-[30rem] max-w-full rounded-2xl ${card}`} />
          <div role="tabpanel" className={stripOnly(props) ? 'mt-3' : `no-scrollbar mt-3 max-h-[42vh] transform-gpu overflow-y-auto p-3 ${card}`}>
            <TabContent {...props} />
          </div>
        </div>
      }
    >
      <div className="flex items-end justify-between gap-3">
        <ProfileAvatar profile={profile} isOwner={isOwner} size={96} neon />
        {isOwner && (
          <div className="pb-1">
            <ProfileButtons {...props} />
          </div>
        )}
      </div>
      <Identity profile={profile} isOwner={isOwner} large />
      <Stats stats={data?.stats ?? null} className="mt-6" />
      <SummaryLink profile={profile} isOwner={isOwner} />
      {!isOwner && (
        <div className="mt-4 flex flex-wrap gap-2 [&>*]:flex-1 [&>*]:justify-center">
          <ProfileButtons {...props} />
        </div>
      )}
    </PhotoShell>
  )
}

/** O que aparece dentro da aba escolhida. */
/** Sem painel em volta (aparece o fundo da página): abas com itens, e Pedidos sempre. */
function stripOnly({ tab, data }: LayoutProps) {
  if (!data) return false
  if (tab === 'pedidos') return true // vazia: só o ícone e o texto, sem painel
  if (tab === 'praias') return data.favorites.length > 0
  return data.sessions.length > 0
}

function TabContent({ tab, isOwner, data, reload }: LayoutProps) {
  if (!data) return <div className="h-32" aria-busy="true" />

  if (tab === 'praias') {
    return data.favorites.length ? (
      <FavoriteSpots spots={data.favorites} sessions={data.sessions} />
    ) : (
      <Empty icon={MapPin} text={isOwner ? 'Nenhuma praia favorita ainda. Toque na ★ de um pico em Picos para ela aparecer aqui.' : 'Nenhuma praia favorita ainda.'} />
    )
  }
  if (tab === 'pedidos') {
    return data.requests.length ? (
      <FriendRequests requests={data.requests} onChanged={reload} />
    ) : (
      <Empty icon={UserPlus} text="Nenhum pedido de amizade agora." />
    )
  }
  return data.sessions.length ? (
    <SessionStrip sessions={data.sessions} />
  ) : (
    <Empty icon={Waves} text={isOwner ? 'Você ainda não registrou nenhuma sessão.' : 'Nenhuma sessão publicada ainda.'}>
      {isOwner && (
        <Link to="/sessoes/nova" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-4 py-2 text-sm font-bold hover:bg-sky-400">
          <Plus className="size-4" /> Registrar sessão
        </Link>
      )}
    </Empty>
  )
}

function Empty({ icon: Icon, text, children }: { icon: LucideIcon; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-8 text-center [text-shadow:0_1px_3px_rgb(0_0_0/0.85)]">
      <Icon className="size-8 text-swell/80 drop-shadow-[0_1px_3px_rgb(0_0_0/0.8)]" />
      <p className="mt-3 text-sm text-white/80">{text}</p>
      {children}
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
        No Sá Surf Waves desde {memberSince.format(new Date(profile.memberSinceUtc))}
      </p>
    </>
  )
}

/** Números do perfil. */
function Stats({ stats, className = '' }: { stats: UserStats | null; className?: string }) {
  const items: [string, number | undefined][] = [
    ['Sessões', stats?.sessions],
    ['Seguidores', stats?.followers],
    ['Amigos', stats?.friends],
  ]
  return (
    <dl className={`grid grid-cols-3 gap-2 ${className}`}>
      {items.map(([label, value]) => (
        <div key={label} className={`rounded-2xl px-2 py-3 text-center ${glassFlat}`}>
          <dd className={`font-display text-2xl font-bold tabular-nums ${value == null ? 'text-white/50' : ''}`}>{value ?? '—'}</dd>
          <dt className="mt-1 text-xs text-white/60">{label}</dt>
        </div>
      ))}
    </dl>
  )
}

/** Atalho para o resumo do surfista (números, praias, mar ideal, recordes). */
function SummaryLink({ profile, isOwner }: { profile: Profile; isOwner: boolean }) {
  return (
    <Link
      to={isOwner ? '/perfil/resumo' : `/u/${profile.username}/resumo`}
      className="mt-2 flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-semibold text-white/85 hover:bg-white/[0.07] hover:text-white"
    >
      <span className="flex items-center gap-2">
        <BarChart3 className="size-4 text-swell" />
        {isOwner ? 'Ver meu resumo' : 'Ver resumo'}
      </span>
      <ChevronRight className="size-4 text-white/50" />
    </Link>
  )
}

function TabButtons({ tab, onTab, isOwner, data, className = '' }: LayoutProps & { className?: string }) {
  const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
    { id: 'sessoes', label: 'Sessões', icon: Waves },
    { id: 'praias', label: 'Praias', icon: MapPin },
  ]
  const requests = data?.requests.length ?? 0
  if (isOwner) tabs.push({ id: 'pedidos', label: requests ? `Pedidos (${requests})` : 'Pedidos', icon: UserPlus })

  return (
    <div role="tablist" className={`flex gap-1 p-1 ${className}`}>
      {tabs.map(({ id, label, icon: Icon }) => (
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

function ProfileButtons({ profile, isOwner, actions, data, reload }: LayoutProps) {
  if (!isOwner) return <RelationshipButtons username={profile.username} relationship={data?.relationship ?? null} onChanged={reload} />
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex gap-2">
        <Link
          to="/perfil/editar"
          className="flex items-center gap-1.5 rounded-full bg-linear-to-r from-sky-400 to-sky-500 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-lg shadow-sky-500/25 hover:from-sky-300 hover:to-sky-400"
        >
          <PencilLine className="size-3.5" />
          Editar perfil
        </Link>
        {actions}
      </div>
      {/* Créditos dos dados e imagens (exigidos pelas licenças) */}
      <Link to="/creditos" className="px-1 text-[11px] text-white/50 underline-offset-2 hover:text-white/80 hover:underline">
        Fontes
      </Link>
    </div>
  )
}
