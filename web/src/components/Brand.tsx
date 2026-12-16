import { Link } from 'react-router'

/**
 * Logo da Sá Surf + nome "SaSurf Co." numa pílula de vidro claro (texto escuro, "Co." no azul),
 * legível sobre qualquer parte da foto. Leva para o mapa.
 * Logo: cópia leve (256 px) de public/logodobgl.png do site sa-surf.
 */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="SaSurf Co., ir para o mapa"
      className={`group flex items-center gap-2 rounded-full border border-white/70 bg-white/75 py-0.5 pr-3 pl-0.5 text-abyss shadow-md shadow-black/20 backdrop-blur-md transition-colors hover:bg-white/90 ${className}`}
    >
      <img
        src="/logo-sasurf-256.png"
        alt=""
        width={36}
        height={36}
        className="size-9 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
      />
      <span className="text-base leading-none font-extrabold tracking-tight">
        SaSurf <span className="text-sky-600">Co.</span>
      </span>
    </Link>
  )
}
