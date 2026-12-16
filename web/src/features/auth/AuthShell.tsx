import type { ReactNode } from 'react'
import { PhotoShell } from '../../components/PhotoShell'

/** Telas de login/cadastro: a moldura com a foto da onda e o formulário no painel da direita. */
export function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <PhotoShell>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1.5 text-sm text-white/65">{subtitle}</p>}
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-8 text-center text-sm text-white/60">{footer}</div>}
    </PhotoShell>
  )
}
