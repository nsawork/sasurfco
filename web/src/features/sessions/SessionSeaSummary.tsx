import { ChevronDown, ChevronUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { useInView } from '../../lib/useInView'
import { Compass } from '../forecast/Compass'
import { WIND_KINDS, formatNumber } from '../forecast/forecastFormat'
import { MiniChart } from '../forecast/MiniChart'
import { TideClock } from '../forecast/TideClock'
import { seaView, useSeaDay } from './seaDay'
import type { Session } from './sessionApi'
import { SessionSeaCard } from './SessionSeaCard'

/**
 * Embaixo das fotos no feed: o mar naquela hora resumido numa linha (ondas, energia, vento, bússola,
 * relógio de maré e o gráfico do dia parado na hora). Tocando, abre o cartão completo.
 * A previsão do dia só é buscada quando o post chega perto da tela.
 */
export function SessionSeaSummary({ session }: { session: Session }) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useInView(ref)
  const day = useSeaDay(session.id, visible)
  const [open, setOpen] = useState(false)
  const { hour, hours, index, tide, when } = seaView(session, day)

  if (!hour) return <div ref={ref} />

  if (open) {
    return (
      <div ref={ref} className="mt-2.5">
        <SessionSeaCard session={session} day={day} stacked>
          <ToggleButton open onClick={() => setOpen(false)} />
        </SessionSeaCard>
      </div>
    )
  }

  const kind = hour.windKind ? WIND_KINDS[hour.windKind] : null
  return (
    <div
      ref={ref}
      className="mt-2.5 rounded-[22px] border border-sky-400/60 bg-abyss/50 px-3 pt-2.5 pb-1.5 shadow-[0_0_20px_rgb(14_165_233/0.22)] backdrop-blur-sm"
    >
      <div className="flex items-center gap-2.5">
        <div className="min-w-0 shrink-0">
          <p className="max-w-[9.5rem] truncate text-[10px] font-bold tracking-widest text-white/50 uppercase">
            {session.spot.name} · {when}
          </p>
          <p className="font-display text-[30px] leading-none font-semibold tracking-tight tabular-nums">
            {formatNumber(hour.waveHeightM)}
            <span className="ml-0.5 text-sm font-medium text-white/55">m</span>
          </p>
          <p className="mt-1 text-[11px] leading-tight font-semibold whitespace-nowrap tabular-nums">
            <span className="text-violet-200">{formatNumber(hour.energyJm2, 0)} J/m²</span>
          </p>
          <p className="text-[11px] leading-tight font-semibold whitespace-nowrap tabular-nums">
            {kind && <span className={kind.className}>{kind.label}</span>}
            <span className="text-white/65"> {formatNumber(hour.windSpeedKmh, 0)} km/h</span>
          </p>
        </div>
        {/* Desenhados no tamanho normal e encolhidos (ponteiros e letras diminuem juntos), como no cartão do mapa */}
        <div className="shrink-0 [&_svg]:size-[52px]">
          <Compass swellFromDeg={hour.swellDirectionDeg ?? hour.waveDirectionDeg} windFromDeg={hour.windDirectionDeg} size={80} />
        </div>
        <div className="shrink-0 [&_svg]:size-[52px]">
          <TideClock angle={tide?.angle ?? null} size={80} />
        </div>
        {/* Gráfico do dia parado na hora da sessão (espaço reservado enquanto carrega) */}
        <div className="min-w-0 flex-1 pt-5">
          {hours.length > 1 && index >= 0 && (
            <MiniChart heights={hours.map((h) => h.waveHeightM)} times={hours.map((h) => h.timeUtc)} index={index} onChange={() => {}} locked bare compactOnPhone />
          )}
        </div>
      </div>
      <ToggleButton open={false} onClick={() => setOpen(true)} />
    </div>
  )
}

function ToggleButton({ open, onClick }: { open: boolean; onClick(): void }) {
  const Icon = open ? ChevronUp : ChevronDown
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className="mx-auto mt-1.5 flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold text-sky-300 hover:bg-white/5 hover:text-sky-200"
    >
      {open ? 'Fechar' : 'Ver o mar completo'} <Icon className="size-3.5" />
    </button>
  )
}
