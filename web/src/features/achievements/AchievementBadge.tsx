import '@fontsource/bebas-neue/400.css'
import { badgeStyle, badgeText, type Achievement } from './achievements'

/** A onda do selo: a crista sobe pela esquerda, enrola para dentro e a base sai para a direita. Usada também no canvas. */
export const WAVE_PATH =
  'M3 46 C 15 45, 24 37, 32 27 C 39 18, 47 13, 55 15 C 59 16, 61 19, 59 21 C 52 19, 45 24, 45 32 C 45 40, 53 45, 62 43 C 54 51, 39 52, 31 45 C 22 51, 11 51, 3 46 Z'

const GLOW = 'drop-shadow(0 0 2px #38bdf8) drop-shadow(0 0 6px #0ea5e9) drop-shadow(0 0 14px #0284c7)'
const TEXT_GLOW = 'drop-shadow(0 0 3px #38bdf8) drop-shadow(0 0 8px #0ea5e9)'

/**
 * Selo de conquista em neon azul. Sessões: o número em cima da onda; as outras: a onda dentro de um círculo com o
 * número embaixo. Ainda não conquistada: cinza e apagada.
 */
export function AchievementBadge({ achievement, size = 60 }: { achievement: Pick<Achievement, 'id' | 'title' | 'group' | 'unlocked'>; size?: number }) {
  const text = badgeText(achievement)
  return (
    <span className={`inline-block ${achievement.unlocked ? '' : 'opacity-30 grayscale'}`} aria-hidden="true">
      {badgeStyle(achievement.group) === 'wave' ? (
        <svg width={size} height={size} viewBox="0 -14 66 70" overflow="visible">
          <path d={WAVE_PATH} fill="#7dd3fc" style={{ filter: GLOW }} />
          <text x="33" y="4" textAnchor="middle" fontFamily="Bebas Neue, Outfit Variable, sans-serif" fontSize="22" fill="#fff" style={{ filter: TEXT_GLOW }}>
            {text}
          </text>
        </svg>
      ) : (
        <svg width={size} height={size} viewBox="0 0 64 64" overflow="visible">
          <circle cx="32" cy="32" r="29" fill="#04121f" stroke="#38bdf8" strokeWidth="1.8" style={{ filter: GLOW }} />
          <g transform="translate(13 9) scale(.58)">
            <path d={WAVE_PATH} fill="#7dd3fc" style={{ filter: GLOW }} />
          </g>
          <text x="32" y="52" textAnchor="middle" fontFamily="Bebas Neue, Outfit Variable, sans-serif" fontSize={text.length > 3 ? 11 : 14} fill="#fff" style={{ filter: TEXT_GLOW }}>
            {text}
          </text>
        </svg>
      )}
    </span>
  )
}
