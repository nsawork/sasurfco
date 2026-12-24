import type { ReactNode } from 'react'
import { PhotoShell } from '../../components/PhotoShell'
import { AuthCompass } from './AuthCompass'

/**
 * Telas de login/cadastro: a moldura com a foto da onda e o formulário no painel da direita.
 * No topo, o título centralizado com um aro de bússola girando devagar atrás.
 */
export function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <PhotoShell mapButton>
      {/* No celular, bússola e título mais compactos para o login caber na tela sem rolar */}
      <header className="relative mb-1 grid h-[180px] place-items-center text-center sm:-mt-16 sm:mb-16 sm:h-[210px] lg:my-0 [&>svg]:scale-[0.8] sm:[&>svg]:scale-100">
        <AuthCompass />
        <div className="relative max-w-[15rem]">
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-sky-300">SÁ SURF WAVES</p>
          <h1 className="mt-1.5 font-display text-[2.6rem] leading-[1.05] font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-[13px] break-words text-white/65">{subtitle}</p>}
        </div>
      </header>
      <div className="mt-4">{children}</div>
      {/* relative: permite pôr algo logo abaixo do rodapé sem mudar a altura da tela (ex.: "Suporte" no login) */}
      {footer && <div className="relative mt-5 text-center text-sm text-white/60 sm:mt-8">{footer}</div>}
    </PhotoShell>
  )
}
