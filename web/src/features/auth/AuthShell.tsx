import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** Moldura das telas de login/cadastro: oceano em degradê com ondas animadas. */
export function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <main className="relative flex min-h-full flex-col overflow-hidden bg-[radial-gradient(120%_80%_at_50%_0%,#0b3a5c_0%,#06223a_45%,#04121f_100%)]">
      <Waves />

      <div className="relative z-10 mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-10">
        <Link to="/" className="mb-8 flex items-center gap-2.5 self-center">
          <img src="/favicon.svg" alt="" className="size-9" />
          <span className="text-xl font-extrabold tracking-tight">SurfCompany</span>
        </Link>

        <div className="glass rounded-3xl p-6 shadow-2xl shadow-black/40">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-white/60">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>

        {footer && <div className="mt-6 text-center text-sm text-white/60">{footer}</div>}
      </div>
    </main>
  )
}

function Waves() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-64 overflow-hidden">
      {[
        { color: '#7dd3fc', opacity: 0.1, duration: '9s', height: 220 },
        { color: '#1e6a8f', opacity: 0.35, duration: '13s', height: 170 },
        { color: '#0b3a5c', opacity: 0.95, duration: '19s', height: 120 },
      ].map((wave) => (
        <svg
          key={wave.duration}
          viewBox="0 0 2880 200"
          preserveAspectRatio="none"
          className="wave-drift absolute bottom-0 left-0 w-[200%]"
          style={{ animationDuration: wave.duration, height: wave.height }}
        >
          <path
            fill={wave.color}
            fillOpacity={wave.opacity}
            // Senoide com período de 720: deslizar metade da largura (1440) encaixa sem emenda.
            d="M0 100 Q 180 50 360 100 T 720 100 T 1080 100 T 1440 100 T 1800 100 T 2160 100 T 2520 100 T 2880 100 V200 H0 Z"
          />
        </svg>
      ))}
    </div>
  )
}
