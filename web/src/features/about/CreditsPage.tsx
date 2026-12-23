import { ChevronLeft, ExternalLink, MessageCircle } from 'lucide-react'
import { useNavigate } from 'react-router'
import { SUPPORT_WHATSAPP } from '../../lib/support'

/** Origem dos dados (as licenças pedem que apareça): só o link e o que vem de lá. */
const SOURCES = [
  { label: 'Open-Meteo', href: 'https://open-meteo.com/', text: 'ondas, vento, maré e clima' },
  { label: 'NASA JPL MUR SST', href: 'https://podaac.jpl.nasa.gov/dataset/MUR-JPL-L4-GLOB-v4.1', text: 'temperatura da água (satélite), via NOAA CoastWatch' },
  { label: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/', text: 'licença dos dados da Open-Meteo' },
  { label: 'Esri World Imagery', href: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9', text: 'imagens de satélite' },
  { label: 'MapLibre', href: 'https://maplibre.org/', text: 'mapa' },
]

/** /creditos — fontes dos dados (exigência das licenças) e o botão de suporte. */
export function CreditsPage() {
  const navigate = useNavigate()

  return (
    <main className="relative isolate min-h-full">
      <div className="mx-auto max-w-2xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 rounded-full bg-abyss/45 px-3 py-1.5 text-sm font-semibold text-white/75 hover:bg-abyss/65"
        >
          <ChevronLeft className="size-4" /> Voltar
        </button>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Fontes</h1>

        <ul className="mt-5 divide-y divide-white/12 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-2 py-3 text-sm">
                <span className="font-bold whitespace-nowrap text-swell group-hover:underline">{s.label}</span>
                <span className="min-w-0 truncate text-white/60">· {s.text}</span>
                <ExternalLink className="ml-auto size-3.5 shrink-0 text-white/50" />
              </a>
            </li>
          ))}
        </ul>

        <a
          href={SUPPORT_WHATSAPP}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 flex h-12 items-center justify-center gap-2 rounded-full bg-linear-to-r from-emerald-500 to-green-500 text-[15px] font-extrabold shadow-lg shadow-emerald-500/30 hover:from-emerald-400 hover:to-green-400"
        >
          <MessageCircle className="size-5" />
          Suporte pelo WhatsApp
        </a>
      </div>
    </main>
  )
}
