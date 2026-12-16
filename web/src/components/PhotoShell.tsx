import type { ReactNode } from 'react'
import { Link } from 'react-router'
// Foto: Jeremy Bishop no Unsplash (Unsplash License: uso livre, inclusive comercial, crédito opcional).
// https://unsplash.com/photos/barrel-wave-in-newport-beach-iftBhUFfecE
import loginPhoto from '../assets/login-barrel.jpg'

/**
 * Moldura com a foto da onda, compartilhada por login, perfil e edição de perfil:
 * o fundo é exatamente o mesmo nas três telas, só o conteúdo do painel muda.
 * Computador: foto ocupando a tela e o conteúdo num painel escuro à direita.
 * Celular: foto no topo, que se funde no fundo escuro onde fica o conteúdo.
 */
export function PhotoShell({ children, overPhoto, withNav = false }: {
  children: ReactNode
  /** Conteúdo extra sobre a parte de baixo da foto (só no computador). */
  overPhoto?: ReactNode
  /** Deixa espaço para o menu de baixo. */
  withNav?: boolean
}) {
  return (
    <main className="relative min-h-full overflow-hidden bg-abyss">
      {/* Foto */}
      {/* No computador a foto fica fixa: se a tela for baixa e a página rolar, a imagem não se mexe. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[38rem] sm:h-[44rem] lg:fixed lg:inset-0 lg:h-auto">
        <img src={loginPhoto} alt="" className="size-full object-cover object-[60%_center]" />
        {/* Celular: a foto desce até sumir no fundo. Computador: escurece em direção ao painel. */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.15)_0%,rgb(4_18_31/0.55)_40%,rgb(4_18_31/0.8)_70%,rgb(4_18_31)_100%)] lg:hidden" />
        {/* Degradê longo: a onda continua visível atrás do painel, só mais escura. */}
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,transparent_0%,transparent_30%,rgb(4_18_31/0.45)_55%,rgb(4_18_31/0.78)_75%,rgb(4_18_31/0.88)_100%)] lg:block" />
      </div>

      <Link
        to="/"
        className="absolute top-[max(1.25rem,env(safe-area-inset-top))] left-5 z-20 flex items-center gap-2.5 lg:top-8 lg:left-10"
      >
        <img src="/favicon.svg" alt="" className="size-9" />
        <span className="text-xl font-extrabold tracking-tight drop-shadow">SurfCompany</span>
      </Link>

      {overPhoto && <div className="absolute right-[32rem] bottom-28 left-10 z-10 hidden lg:block">{overPhoto}</div>}

      {/* Painel */}
      <section
        className={`relative z-10 flex min-h-full flex-col px-5 lg:ml-auto lg:min-h-dvh lg:w-[30rem] lg:justify-center lg:px-12 lg:pt-10 ${
          // Com o menu de baixo, a foto ocupa menos espaço no celular para o conteúdo caber sem rolar.
          withNav ? 'pt-32 pb-32 sm:pt-56 lg:pb-28' : 'pt-60 pb-10 sm:pt-80'
        }`}
      >
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </section>
    </main>
  )
}
