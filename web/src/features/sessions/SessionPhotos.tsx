import { Waves } from 'lucide-react'
import { useState, type UIEvent } from 'react'
import { cloudinaryResized } from './sessionApi'

/**
 * Fotos da sessão num quadro de tamanho FIXO, seja qual for o formato da foto enviada:
 * a foto aparece inteira (sem cortar) e as sobras ficam transparentes (aparece o fundo da página).
 * Com mais de uma foto, vira um carrossel (deslizar para o lado) com bolinhas.
 */
export function SessionPhotos({ urls, alt }: { urls: string[]; alt: string }) {
  const [index, setIndex] = useState(0)

  if (urls.length === 0) {
    return (
      <div className="grid size-full place-items-center bg-[radial-gradient(120%_80%_at_50%_30%,#0c4a6e,#04121f)]">
        <Waves className="size-16 text-sky-300/40" strokeWidth={1.4} />
      </div>
    )
  }

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget
    setIndex(Math.round(el.scrollLeft / el.clientWidth))
  }

  return (
    <div className="relative size-full">
      <div className="no-scrollbar flex size-full snap-x snap-mandatory overflow-x-auto" onScroll={onScroll}>
        {urls.map((url, i) => (
          <div key={url} className="relative size-full shrink-0 snap-center overflow-hidden">
            {/* Frente: a foto inteira, sem cortar */}
            <img
              src={cloudinaryResized(url, 1080)}
              alt={urls.length > 1 ? `${alt} (${i + 1} de ${urls.length})` : alt}
              loading="lazy"
              className="relative size-full object-contain"
            />
          </div>
        ))}
      </div>
      {urls.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {urls.map((url, i) => (
            <span key={url} className={`size-1.5 rounded-full transition ${i === index ? 'bg-white' : 'bg-white/40'}`} />
          ))}
        </div>
      )}
    </div>
  )
}
