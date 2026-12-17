import { ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router'
import { PageBackdrop } from '../../components/PageBackdrop'
import { satelliteConfig } from '../../lib/mapConfig'

const SOURCES = [
  {
    title: 'Imagens de satélite',
    text: satelliteConfig.attribution,
    link: { label: 'Esri World Imagery', href: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9' },
  },
  {
    title: 'Ondas e swell',
    text: 'NOAA GFS Wave 0.25° (WAVEWATCH III), via Open-Meteo.com.',
    link: { label: 'open-meteo.com', href: 'https://open-meteo.com/' },
  },
  {
    title: 'Vento',
    text: 'NOAA GFS, via Open-Meteo.com.',
    link: { label: 'open-meteo.com', href: 'https://open-meteo.com/' },
  },
  {
    title: 'Maré (estimada)',
    text: 'Nível do mar do modelo de correntes da Météo-France, via Open-Meteo.com. Não serve para navegação.',
    link: { label: 'open-meteo.com', href: 'https://open-meteo.com/' },
  },
  {
    title: 'Licença dos dados de previsão',
    text: 'Os dados da Open-Meteo são distribuídos sob a licença Creative Commons Atribuição 4.0.',
    link: { label: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' },
  },
  {
    title: 'Mapa',
    text: 'Desenhado com MapLibre GL JS (licença BSD).',
    link: { label: 'maplibre.org', href: 'https://maplibre.org/' },
  },
]

/** /creditos — de onde vêm os dados e as imagens (exigência das licenças). */
export function CreditsPage() {
  const navigate = useNavigate()

  return (
    <main className="relative isolate min-h-full">
      <PageBackdrop />
      <div className="mx-auto max-w-2xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 lg:pt-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 rounded-full bg-abyss/45 px-3 py-1.5 text-sm font-semibold text-white/75 hover:bg-abyss/65"
        >
          <ChevronLeft className="size-4" /> Voltar
        </button>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Fontes e créditos</h1>
        <p className="mt-1 text-sm text-white/60">De onde vêm os dados e as imagens do SaSurf Co.</p>

        <ul className="mt-6 space-y-2">
          {SOURCES.map((s) => (
            <li key={s.title} className="rounded-2xl border border-white/12 bg-abyss/50 px-4 py-3">
              <p className="text-[11px] font-semibold tracking-wide text-white/55 uppercase">{s.title}</p>
              <p className="mt-1 text-sm">{s.text}</p>
              <a href={s.link.href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm font-semibold text-swell hover:underline">
                {s.link.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
