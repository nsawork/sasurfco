import type { LucideIcon } from 'lucide-react'
import { PageBackdrop } from './PageBackdrop'

interface Props {
  icon: LucideIcon
  title: string
  description: string
}

/** Tela das seções que ainda serão construídas. Não mostra dados de mentira. */
export function ComingSoon({ icon: Icon, title, description }: Props) {
  return (
    <main className="relative isolate flex min-h-full items-center justify-center px-6 pb-32">
      <PageBackdrop />

      <div className="flex max-w-md flex-col items-center rounded-3xl border border-white/12 bg-abyss/45 px-8 py-10 text-center shadow-2xl shadow-black/30">
        <span className="grid size-16 place-items-center rounded-full bg-tide/35 text-swell shadow-[0_0_24px_rgb(56_189_248/0.25)]">
          <Icon className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/65">{description}</p>
        <span className="mt-5 rounded-full border border-white/15 px-3 py-1 text-xs text-white/60">Em construção</span>
      </div>
    </main>
  )
}
