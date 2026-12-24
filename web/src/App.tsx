import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { Route, Routes, useLocation, useNavigationType } from 'react-router'
import { AppBackdrop, type BackdropMode } from './components/AppBackdrop'
import { BottomNav } from './components/BottomNav'
import { WakeUpScreen } from './components/WakeUpScreen'
import { RequireAuth } from './features/auth/RequireAuth'

/**
 * Cada tela vira um arquivo separado, baixado só quando a pessoa abre a tela: quem entra pelo login não baixa
 * o mapa (a parte mais pesada), e a primeira tela aparece mais rápido. As telas exportam pelo nome, por isso o nome vai junto.
 */
function lazyPage<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }))
}

const LoginPage = lazyPage(() => import('./features/auth/LoginPage'), 'LoginPage')
const ForgotPasswordPage = lazyPage(() => import('./features/auth/PasswordPages'), 'ForgotPasswordPage')
const ResetPasswordPage = lazyPage(() => import('./features/auth/PasswordPages'), 'ResetPasswordPage')
const RegisterPage = lazyPage(() => import('./features/auth/RegisterPage'), 'RegisterPage')
const CreditsPage = lazyPage(() => import('./features/about/CreditsPage'), 'CreditsPage')
const FeedPage = lazyPage(() => import('./features/feed/FeedPage'), 'FeedPage')
const WavesPage = lazyPage(() => import('./features/forecast/WavesPage'), 'WavesPage')
const MapPage = lazyPage(() => import('./features/map/MapPage'), 'MapPage')
const EditProfilePage = lazyPage(() => import('./features/profile/EditProfilePage'), 'EditProfilePage')
const MyProfilePage = lazyPage(() => import('./features/profile/ProfilePages'), 'MyProfilePage')
const PublicProfilePage = lazyPage(() => import('./features/profile/ProfilePages'), 'PublicProfilePage')
const MySummaryPage = lazyPage(() => import('./features/profile/SummaryPage'), 'MySummaryPage')
const PublicSummaryPage = lazyPage(() => import('./features/profile/SummaryPage'), 'PublicSummaryPage')
const SummaryStoryPage = lazyPage(() => import('./features/profile/SummaryStoryPage'), 'SummaryStoryPage')
const NotificationsPage = lazyPage(() => import('./features/notifications/NotificationsPage'), 'NotificationsPage')
const NewSessionPage = lazyPage(() => import('./features/sessions/NewSessionPage'), 'NewSessionPage')
const SessionDetailPage = lazyPage(() => import('./features/sessions/SessionDetailPage'), 'SessionDetailPage')
const StoryPage = lazyPage(() => import('./features/sessions/story/StoryPage'), 'StoryPage')
const SpotsPage = lazyPage(() => import('./features/spots/SpotsPage'), 'SpotsPage')

// Telas de login/cadastro ocupam a tela toda, sem a barra de navegação.
const AUTH_ROUTES = ['/entrar', '/cadastro', '/esqueci-senha', '/redefinir-senha']

/** Login, cadastro e perfil usam a foto nítida; o resto, a foto borrada. */
function backdropMode(pathname: string): BackdropMode {
  return AUTH_ROUTES.includes(pathname) || pathname.startsWith('/perfil') || pathname.startsWith('/u/') || pathname === '/notificacoes' ? 'photo' : 'blur'
}

/**
 * Toda página aberta começa no topo (antes abria no meio quando a anterior estava rolada).
 * O "voltar" do navegador (POP) não entra aqui: ele devolve a pessoa para onde ela estava.
 * Trocar só o ?spot (Mapa/Ondas) não muda o caminho, então não pula para o topo.
 */
function useScrollToTopOnNewPage(pathname: string) {
  const navigationType = useNavigationType()
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigationType])
}

export default function App() {
  const { pathname } = useLocation()
  useScrollToTopOnNewPage(pathname)
  const showNav = !AUTH_ROUTES.includes(pathname)

  return (
    <div className="h-full">
      {/* Fundo fora das rotas: continua montado ao trocar de página (sem piscar preto nem recarregar a foto). */}
      <AppBackdrop mode={backdropMode(pathname)} />
      {/* Enquanto o arquivo da tela chega, aparece só o fundo (que já está na tela). */}
      <Suspense fallback={null}>
        <Routes>
          <Route index element={<MapPage />} />
          <Route path="picos" element={<SpotsPage />} />
          <Route path="ondas" element={<WavesPage />} />
          <Route path="creditos" element={<CreditsPage />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="sessoes/nova" element={<RequireAuth><NewSessionPage /></RequireAuth>} />
          <Route path="sessoes/:id" element={<SessionDetailPage />} />
          <Route path="sessoes/:id/story" element={<RequireAuth><StoryPage /></RequireAuth>} />

          <Route path="entrar" element={<LoginPage />} />
          <Route path="cadastro" element={<RegisterPage />} />
          <Route path="esqueci-senha" element={<ForgotPasswordPage />} />
          <Route path="redefinir-senha" element={<ResetPasswordPage />} />

          <Route path="perfil" element={<RequireAuth><MyProfilePage /></RequireAuth>} />
          <Route path="perfil/editar" element={<RequireAuth><EditProfilePage /></RequireAuth>} />
          <Route path="notificacoes" element={<RequireAuth><NotificationsPage /></RequireAuth>} />
          <Route path="perfil/resumo" element={<RequireAuth><MySummaryPage /></RequireAuth>} />
          <Route path="perfil/resumo/postar" element={<RequireAuth><SummaryStoryPage /></RequireAuth>} />
          <Route path="u/:username" element={<PublicProfilePage />} />
          <Route path="u/:username/resumo" element={<PublicSummaryPage />} />
        </Routes>
      </Suspense>
      {showNav && <BottomNav />}
      <WakeUpScreen />
    </div>
  )
}
