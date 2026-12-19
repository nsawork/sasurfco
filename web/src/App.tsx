import { Route, Routes, useLocation } from 'react-router'
import { AppBackdrop, type BackdropMode } from './components/AppBackdrop'
import { BottomNav } from './components/BottomNav'
import { LoginPage } from './features/auth/LoginPage'
import { ForgotPasswordPage, ResetPasswordPage } from './features/auth/PasswordPages'
import { RegisterPage } from './features/auth/RegisterPage'
import { RequireAuth } from './features/auth/RequireAuth'
import { CreditsPage } from './features/about/CreditsPage'
import { FeedPage } from './features/feed/FeedPage'
import { WavesPage } from './features/forecast/WavesPage'
import { MapPage } from './features/map/MapPage'
import { EditProfilePage } from './features/profile/EditProfilePage'
import { MyProfilePage, PublicProfilePage } from './features/profile/ProfilePages'
import { MySummaryPage, PublicSummaryPage } from './features/profile/SummaryPage'
import { NotificationsPage } from './features/notifications/NotificationsPage'
import { NewSessionPage } from './features/sessions/NewSessionPage'
import { SessionDetailPage } from './features/sessions/SessionDetailPage'
import { SpotsPage } from './features/spots/SpotsPage'

// Telas de login/cadastro ocupam a tela toda, sem a barra de navegação.
const AUTH_ROUTES = ['/entrar', '/cadastro', '/esqueci-senha', '/redefinir-senha']

/** Login, cadastro e perfil usam a foto nítida; o resto, a foto borrada. */
function backdropMode(pathname: string): BackdropMode {
  return AUTH_ROUTES.includes(pathname) || pathname.startsWith('/perfil') || pathname.startsWith('/u/') || pathname === '/notificacoes' ? 'photo' : 'blur'
}

export default function App() {
  const { pathname } = useLocation()
  const showNav = !AUTH_ROUTES.includes(pathname)

  return (
    <div className="h-full">
      {/* Fundo fora das rotas: continua montado ao trocar de página (sem piscar preto nem recarregar a foto). */}
      <AppBackdrop mode={backdropMode(pathname)} />
      <Routes>
        <Route index element={<MapPage />} />
        <Route path="picos" element={<SpotsPage />} />
        <Route path="ondas" element={<WavesPage />} />
        <Route path="creditos" element={<CreditsPage />} />
        <Route path="feed" element={<FeedPage />} />
        <Route path="sessoes/nova" element={<RequireAuth><NewSessionPage /></RequireAuth>} />
        <Route path="sessoes/:id" element={<SessionDetailPage />} />

        <Route path="entrar" element={<LoginPage />} />
        <Route path="cadastro" element={<RegisterPage />} />
        <Route path="esqueci-senha" element={<ForgotPasswordPage />} />
        <Route path="redefinir-senha" element={<ResetPasswordPage />} />

        <Route path="perfil" element={<RequireAuth><MyProfilePage /></RequireAuth>} />
        <Route path="perfil/editar" element={<RequireAuth><EditProfilePage /></RequireAuth>} />
        <Route path="notificacoes" element={<RequireAuth><NotificationsPage /></RequireAuth>} />
        <Route path="perfil/resumo" element={<RequireAuth><MySummaryPage /></RequireAuth>} />
        <Route path="u/:username" element={<PublicProfilePage />} />
        <Route path="u/:username/resumo" element={<PublicSummaryPage />} />
      </Routes>
      {showNav && <BottomNav />}
    </div>
  )
}
