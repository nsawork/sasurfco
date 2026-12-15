import { Newspaper, UserRound, Waves } from 'lucide-react'
import { Route, Routes } from 'react-router'
import { BottomNav } from './components/BottomNav'
import { ComingSoon } from './components/ComingSoon'
import { MapPage } from './features/map/MapPage'
import { SpotsPage } from './features/spots/SpotsPage'

export default function App() {
  return (
    <div className="h-full">
      <Routes>
        <Route index element={<MapPage />} />
        <Route path="picos" element={<SpotsPage />} />
        <Route
          path="ondas"
          element={<ComingSoon icon={Waves} title="Ondas" description="Altura, período, swell e vento de cada pico, hora a hora." />}
        />
        <Route
          path="feed"
          element={<ComingSoon icon={Newspaper} title="Surf Feed" description="Sessões publicadas pela comunidade, com fotos, curtidas e comentários." />}
        />
        <Route
          path="perfil"
          element={<ComingSoon icon={UserRound} title="Perfil" description="Sua foto, bio, estatísticas, sessões, praias visitadas e publicações." />}
        />
      </Routes>
      <BottomNav />
    </div>
  )
}
