import { LogOut } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError, apiGet } from '../../lib/api'
import { useAuth } from '../auth/authContext'
import { ProfileView, type Profile } from './ProfileView'

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; profile: Profile }

function StateMessage({ children }: { children: ReactNode }) {
  return <div className="grid h-full place-items-center px-6 pb-24 text-center text-sm text-white/60">{children}</div>
}

/** /perfil: o perfil de quem está logado. */
export function MyProfilePage() {
  const { authRequest, logout } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    authRequest<Profile>('/api/me/profile', { signal: controller.signal })
      .then((profile) => setState({ status: 'ready', profile }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({ status: 'error', message: error instanceof ApiError ? error.message : 'Erro inesperado.' })
      })
    return () => controller.abort()
  }, [authRequest])

  if (state.status === 'loading') return <div className="h-full" aria-busy="true" />
  if (state.status === 'error') return <StateMessage>Não foi possível carregar o perfil. {state.message}</StateMessage>

  return (
    <ProfileView
      profile={state.profile}
      isOwner
      actions={
        <>
          <button
            type="button"
            onClick={async () => {
              await logout()
              navigate('/', { replace: true })
            }}
            className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold hover:bg-white/10"
          >
            <LogOut className="size-4" />
            Sair
          </button>
          {/* Créditos dos dados e imagens (exigidos pelas licenças) */}
          <Link to="/creditos" className="flex items-center px-2 py-2 text-sm text-white/45 underline-offset-2 hover:text-white/80 hover:underline">
            Fontes
          </Link>
        </>
      }
    />
  )
}

/** /u/:username: perfil público de qualquer surfista. */
export function PublicProfilePage() {
  const { username = '' } = useParams()
  const { state: auth } = useAuth()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    apiGet<Profile>(`/api/profiles/${encodeURIComponent(username)}`, controller.signal)
      .then((profile) => setState({ status: 'ready', profile }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = error instanceof ApiError && error.status === 404 ? 'Surfista não encontrado.' : 'Não foi possível carregar o perfil.'
        setState({ status: 'error', message })
      })
    return () => controller.abort()
  }, [username])

  if (state.status === 'loading') return <div className="h-full" aria-busy="true" />
  if (state.status === 'error') return <StateMessage>{state.message}</StateMessage>

  const isOwner = auth.status === 'authenticated' && auth.user.username === state.profile.username
  return <ProfileView profile={state.profile} isOwner={isOwner} />
}
