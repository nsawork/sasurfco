import { formatHour, untilLabel } from './forecastFormat'

/**
 * Hora escolhida em destaque (Ondas e cartão do mapa): grande e colorida, para a pessoa saber de que hora
 * são os números. Verde "AGORA" na hora atual; azul brilhante "QUI 14:00" nas outras, com "daqui a 5 h" embaixo.
 */
export function SelectedTime({ iso, index, size = 'lg' }: { iso: string | undefined; index: number; size?: 'lg' | 'md' }) {
  if (!iso) return null
  const now = index === 0
  const label = now
    ? 'AGORA'
    : `${new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').toUpperCase()} ${formatHour(iso)}`

  return (
    <p aria-live="polite" className="leading-tight">
      <span
        className={`font-display font-bold tracking-wide tabular-nums ${size === 'lg' ? 'text-2xl' : 'text-lg'} ${
          now ? 'text-emerald-300' : 'text-sky-300 [text-shadow:0_0_14px_rgb(56_189_248/0.6)]'
        }`}
      >
        {label}
      </span>
      {/* Grande (Ondas): "daqui a..." embaixo. Médio (cartão do mapa): ao lado, para não aumentar o cartão. */}
      <span className={`font-semibold text-white/65 ${size === 'lg' ? 'block text-xs' : 'ml-1.5 text-[10.5px]'}`}>
        {now ? 'previsão desta hora' : untilLabel(iso)}
      </span>
    </p>
  )
}
