import type { ReactNode } from 'react'
import { Brand } from './Brand'

/**
 * Moldura das telas com a foto da onda nítida (login, perfil e edição de perfil).
 * A foto em si vem do AppBackdrop (fundo único do app); aqui ficam só a marca e o painel.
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
    <main className="page-in relative min-h-full overflow-hidden">
      <Brand className="absolute top-[max(1rem,env(safe-area-inset-top))] left-5 z-20 lg:top-7 lg:left-10" />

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
