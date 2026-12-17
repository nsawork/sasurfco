import { formatScore } from './sessionApi'

/** Placar neon da nota dos juízes, como num campeonato de surf ("NOTA 6,77 · 12 juízes"). */
export function ScorePlacard({ average, count, size = 'md' }: { average: number | null; count: number; size?: 'md' | 'lg' }) {
  const big = size === 'lg'
  return (
    <div
      className={`rounded-2xl border-[1.5px] border-sky-400 bg-abyss/85 text-center shadow-[0_0_18px_rgb(56_189_248/0.45)] backdrop-blur-sm ${
        big ? 'px-5 py-3' : 'px-3 py-2'
      }`}
    >
      <p className="text-[10px] font-extrabold tracking-[0.14em] text-white/60">NOTA</p>
      <p
        className={`font-display leading-none font-bold text-sky-50 tabular-nums [text-shadow:0_0_10px_#38bdf8] ${big ? 'text-5xl' : 'text-[28px]'}`}
      >
        {average == null ? '–' : formatScore(average)}
      </p>
      <p className="mt-0.5 text-[10.5px] text-white/60">
        {count === 0 ? 'sem juízes' : count === 1 ? '1 juiz' : `${count} juízes`}
      </p>
    </div>
  )
}
