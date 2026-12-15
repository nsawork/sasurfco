import type { LucideIcon } from 'lucide-react'

interface Props {
  icon: LucideIcon
  title: string
  description: string
}

/** Tela das seções que ainda serão construídas. Não mostra dados de mentira. */
export function ComingSoon({ icon: Icon, title, description }: Props) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-6 pb-32 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-tide/25 text-swell">
        <Icon className="size-7" />
      </span>
      <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/60">{description}</p>
      <span className="mt-5 rounded-full border border-white/15 px-3 py-1 text-xs text-white/60">Em construção</span>
    </main>
  )
}
