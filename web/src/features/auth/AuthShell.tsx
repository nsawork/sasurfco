import type { ReactNode } from 'react'
import { Link } from 'react-router'
// Foto: Jeremy Bishop no Unsplash (Unsplash License: uso livre, inclusive comercial).
// https://unsplash.com/photos/barrel-wave-in-newport-beach-iftBhUFfecE
import loginPhoto from '../../assets/login-barrel.jpg'

/**
 * Moldura das telas de login/cadastro.
 * Computador: foto ocupando a tela e o formulário num painel escuro à direita.
 * Celular: foto no topo, que se funde no fundo escuro onde fica o formulário.
 */
export function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <main className="relative min-h-full overflow-hidden bg-abyss">
      {/* Foto */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[38rem] sm:h-[44rem] lg:inset-0 lg:h-auto">
        <img src={loginPhoto} alt="" className="size-full object-cover object-[60%_center]" />
        {/* Celular: a foto desce até sumir no fundo. Computador: escurece em direção ao painel. */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.15)_0%,rgb(4_18_31/0.55)_40%,rgb(4_18_31/0.8)_70%,rgb(4_18_31)_100%)] lg:hidden" />
        {/* Degradê longo: a onda continua visível atrás do formulário, só mais escura. */}
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,transparent_0%,transparent_30%,rgb(4_18_31/0.45)_55%,rgb(4_18_31/0.78)_75%,rgb(4_18_31/0.88)_100%)] lg:block" />
      </div>

      <Link
        to="/"
        className="absolute top-[max(1.25rem,env(safe-area-inset-top))] left-5 z-20 flex items-center gap-2.5 lg:top-8 lg:left-10"
      >
        <img src="/favicon.svg" alt="" className="size-9" />
        <span className="text-xl font-extrabold tracking-tight drop-shadow">SurfCompany</span>
      </Link>

      <a
        href="https://unsplash.com/photos/barrel-wave-in-newport-beach-iftBhUFfecE"
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-4 left-5 z-20 hidden text-[11px] text-white/50 hover:text-white/80 lg:block"
      >
        Foto: Jeremy Bishop / Unsplash
      </a>

      {/* Formulário */}
      <section className="relative z-10 flex min-h-full flex-col px-5 pt-60 pb-10 sm:pt-80 lg:ml-auto lg:min-h-dvh lg:w-[30rem] lg:justify-center lg:px-12 lg:pt-10">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-white/65">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-white/60">{footer}</div>}
        </div>
      </section>
    </main>
  )
}
