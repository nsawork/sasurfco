import { Map } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Brand } from './Brand'

/**
 * Moldura das telas com a foto da onda nítida (login, perfil e edição de perfil).
 * A foto em si vem do AppBackdrop (fundo único do app); aqui ficam só a marca e o painel.
 * Computador: foto ocupando a tela e o conteúdo num painel escuro à direita.
 * Celular: foto no topo, que se funde no fundo escuro onde fica o conteúdo.
 */
export function PhotoShell({ children, overPhoto, withNav = false, mapButton = false }: {
  children: ReactNode
  /** Conteúdo extra sobre a parte de baixo da foto (só no computador). */
  overPhoto?: ReactNode
  /** Deixa espaço para o menu de baixo. */
  withNav?: boolean
  /** Login e cadastro: só a logo num canto e o botão azul "Mapa →" no outro (os dois levam ao mapa), no lugar da pílula da marca. */
  mapButton?: boolean
}) {
  return (
    <main className="page-in relative min-h-full overflow-hidden">
      {mapButton ? (
        // Celular: logo num canto e o botão no outro. Computador: o botão logo ao lado da logo, sobre a foto.
        <div className="absolute inset-x-5 top-[max(1rem,env(safe-area-inset-top))] z-20 flex items-center justify-between lg:top-7 lg:right-auto lg:left-10 lg:justify-start lg:gap-3">
          {/* A logo também leva ao mapa (quem toca nela espera isso), mas o botão é o caminho que aparece. */}
          <Link to="/" aria-label="Sá Surf Waves, ir para o mapa" className="group shrink-0">
            <img
              src="/logo-sasurf-waves-256.png"
              alt=""
              width={44}
              height={44}
              className="size-11 rounded-full border-2 border-white/80 bg-white shadow-md shadow-black/30 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
            />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-sky-500/40 transition hover:bg-sky-400"
          >
            <Map className="size-4" /> Mapa <span aria-hidden>→</span>
          </Link>
        </div>
      ) : (
        <Brand className="absolute top-[max(1rem,env(safe-area-inset-top))] left-5 z-20 lg:top-7 lg:left-10" />
      )}

      {overPhoto && <div className="absolute right-[32rem] bottom-28 left-10 z-10 hidden lg:block">{overPhoto}</div>}

      {/* Painel */}
      <section
        className={`relative z-10 flex min-h-full flex-col px-5 lg:ml-auto lg:min-h-dvh lg:w-[30rem] lg:justify-center lg:px-12 lg:pt-10 ${
          // Com o menu de baixo, a foto ocupa menos espaço no celular para o conteúdo caber sem rolar.
          // Sem o menu (login e cadastro): no celular o formulário sobe para caber na tela sem rolar.
          withNav ? 'pt-32 pb-32 sm:pt-56 lg:pb-28' : 'pt-24 pb-8 sm:pt-80 sm:pb-10'
        }`}
      >
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </section>
    </main>
  )
}
