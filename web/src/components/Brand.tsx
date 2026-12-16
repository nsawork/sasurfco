import { Link } from 'react-router'

/**
 * Logo da Sá Surf + nome "SaSurf Co." (o "Co." no azul do app), numa pílula de vidro escuro
 * para ficar legível sobre qualquer parte da foto. Leva para o mapa.
 */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="SaSurf Co., ir para o mapa"
      className={`group flex items-center gap-2.5 rounded-full border border-white/12 bg-abyss/70 py-1 pr-4 pl-1 shadow-lg shadow-black/25 backdrop-blur-md transition-colors hover:bg-abyss/80 ${className}`}
    >
      <img
        src="/logo-sasurf.png"
        alt=""
        className="size-12 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
      />
      <span className="text-[21px] leading-none font-extrabold tracking-tight">
        SaSurf <span className="text-swell">Co.</span>
      </span>
    </Link>
  )
}
