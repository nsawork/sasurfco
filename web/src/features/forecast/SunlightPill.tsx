import { Moon, Sun } from 'lucide-react'
import { formatHour } from './forecastFormat'
import { lightAt } from './sunlight'

/**
 * Etiqueta de luz da hora escolhida em Ondas. De dia: sol dourado com a janela de luz ("4:58 – 19:17", da primeira
 * à última luz). De noite: lua com a hora em que volta a dar para surfar ("1ª luz às 4:58").
 */
export function SunlightPill({ iso, latitude, longitude }: { iso: string | undefined; latitude: number; longitude: number }) {
  if (!iso) return null
  const light = lightAt(Date.parse(iso), latitude, longitude)
  if (!light) return null
  const time = (ms: number) => formatHour(new Date(ms).toISOString())

  return light.isDay ? (
    <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-200/35 bg-amber-200/10 px-2.5 py-1 text-xs font-bold text-amber-200 tabular-nums">
      <Sun className="size-3.5" aria-hidden />
      <span className="sr-only">Luz do dia: </span>
      {time(light.firstLightMs)} – {time(light.lastLightMs)}
    </span>
  ) : (
    <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-200/40 bg-indigo-200/10 px-2.5 py-1 text-xs font-bold text-indigo-100 tabular-nums">
      <Moon className="size-3.5" aria-hidden />
      1ª luz às {time(light.nextFirstLightMs)}
    </span>
  )
}
