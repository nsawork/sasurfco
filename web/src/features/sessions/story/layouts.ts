import { coverPlacement, type Crop, type Rect } from './crop'
import type { StoryBadge, StoryData } from './storyData'

/**
 * Tamanhos do Instagram: story 9:16 (1080 × 1920) e feed 4:5 (1080 × 1350). A largura é sempre 1080; as medidas dos
 * layouts foram pensadas numa tela de 360 de largura: u = 3. Quem fica embaixo conta a partir da altura (H).
 */
export const STORY_W = 1080
export const STORY_H = 1920
export const FEED_H = 1350
export type StoryFormat = 'story' | 'feed'
export const FORMAT_HEIGHT: Record<StoryFormat, number> = { story: STORY_H, feed: FEED_H }
export const u = STORY_W / 360

export const SKY = '#38bdf8'
export const NAVY = '#04121f'
export const BEBAS = '"Bebas Neue", "Outfit Variable", sans-serif'
export const OUTFIT = '"Outfit Variable", "Manrope Variable", sans-serif'
export const MANROPE = '"Manrope Variable", system-ui, sans-serif'

export interface StoryAssets {
  /** null = sessão sem foto (só a imagem de conquista aceita: o fundo vira o escuro com brilho neon). */
  photo: HTMLImageElement | null
  logo: HTMLImageElement
}

export interface StoryLayout {
  id: string
  name: string
  /** H = altura da imagem (story ou feed). */
  draw(ctx: CanvasRenderingContext2D, data: StoryData, assets: StoryAssets, crop: Crop, H: number): void
}

export const full = (H: number): Rect => ({ x: 0, y: 0, w: STORY_W, h: H })

// ---------- ajudantes de desenho ----------

export function photo(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, rect: Rect, crop: Crop) {
  if (!img) {
    // Sem foto: escuro com um brilho azul no meio, como letreiro neon.
    const g = ctx.createRadialGradient(rect.x + rect.w / 2, rect.y + rect.h * 0.4, 0, rect.x + rect.w / 2, rect.y + rect.h * 0.4, rect.h * 0.6)
    g.addColorStop(0, '#0b3b5e')
    g.addColorStop(1, '#020b14')
    ctx.fillStyle = g
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
    return
  }
  const p = coverPlacement(img.naturalWidth, img.naturalHeight, rect, crop)
  ctx.save()
  ctx.beginPath()
  ctx.rect(rect.x, rect.y, rect.w, rect.h)
  ctx.clip()
  ctx.drawImage(img, p.x, p.y, p.w, p.h)
  ctx.restore()
}

/** Degradê vertical com paradas [posição 0–1, cor]. */
export function shade(ctx: CanvasRenderingContext2D, stops: [number, string][], rect: Rect, horizontal = false) {
  const g = horizontal ? ctx.createLinearGradient(rect.x, 0, rect.x + rect.w, 0) : ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h)
  for (const [at, color] of stops) g.addColorStop(at, color)
  ctx.fillStyle = g
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
}

export function logo(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.clip()
  ctx.drawImage(img, x, y, size, size)
  ctx.restore()
  ctx.beginPath()
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  ctx.lineWidth = 2 * u
  ctx.strokeStyle = '#fff'
  ctx.stroke()
}

/** Texto com espaço entre as letras (feito à mão: nem todo navegador tem letterSpacing no canvas). */
export function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  font: string,
  options: { color?: string; align?: CanvasTextAlign; spacing?: number; stroke?: number; alpha?: number } = {},
) {
  const { color = '#fff', align = 'left', spacing = 0, stroke, alpha = 1 } = options
  ctx.save()
  ctx.font = font
  ctx.globalAlpha = alpha
  ctx.textBaseline = 'alphabetic'
  const chars = [...value]
  const width = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1)
  let cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x
  for (const ch of spacing ? chars : [value]) {
    if (stroke) {
      ctx.lineWidth = stroke
      ctx.strokeStyle = color
      ctx.strokeText(ch, cx, y)
    } else {
      ctx.fillStyle = color
      ctx.fillText(ch, cx, y)
    }
    cx += ctx.measureText(ch).width + spacing
  }
  ctx.restore()
  return width
}

/** Maior tamanho de fonte (até max) em que o texto cabe na largura: nomes de pico compridos não estouram. */
export function fit(ctx: CanvasRenderingContext2D, value: string, family: string, weight: number, max: number, width: number) {
  ctx.font = `${weight} ${max}px ${family}`
  const measured = ctx.measureText(value).width
  return measured <= width ? max : Math.floor((max * width) / measured)
}

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  ctx.beginPath()
  ctx.roundRect(r.x, r.y, r.w, r.h, radius)
}

export const dash = (v: string | null) => v ?? '—'
export const upper = (v: string | null) => (v ? v.toUpperCase() : '—')

// ---------- os layouts aprovados ----------

/** 2. Cartão "o mar naquela hora": foto cheia e um cartão escuro embaixo, igual ao do app. */
const seaCard: StoryLayout = {
  id: 'cartao',
  name: 'Cartão do mar',
  draw(ctx, d, a, crop, H) {
    photo(ctx, a.photo, full(H), crop)
    shade(ctx, [[0, 'rgba(2,11,20,0.7)'], [0.3, 'rgba(2,11,20,0)'], [0.55, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.85)']], full(H))
    logo(ctx, a.logo, 14 * u, 16 * u, 30 * u)
    text(ctx, 'Sá Surf Waves', 50 * u, 36 * u, `800 ${12 * u}px ${MANROPE}`)

    const card = { x: 12 * u, y: H - 150 * u, w: STORY_W - 24 * u, h: 136 * u }
    roundRect(ctx, card, 18 * u)
    ctx.fillStyle = 'rgba(4,18,31,0.85)'
    ctx.fill()
    ctx.lineWidth = 1 * u
    ctx.strokeStyle = 'rgba(56,189,248,0.45)'
    ctx.stroke()

    const left = card.x + 14 * u
    const spotSize = fit(ctx, d.spot, OUTFIT, 700, 26 * u, 190 * u)
    text(ctx, d.spot, left, card.y + 34 * u, `700 ${spotSize}px ${OUTFIT}`)
    text(ctx, `${d.city} · ${d.day} · ${d.hour}`, left, card.y + 52 * u, `600 ${12 * u}px ${MANROPE}`, { alpha: 0.8 })
    if (d.height) {
      const mW = text(ctx, ' m', card.x + card.w - 14 * u, card.y + 50 * u, `600 ${18 * u}px ${OUTFIT}`, { align: 'right', alpha: 0.7 })
      text(ctx, d.height, card.x + card.w - 14 * u - mW, card.y + 50 * u, `700 ${46 * u}px ${OUTFIT}`, { align: 'right' })
    }
    const details = [d.period, d.wind && `vento ${d.wind}`, d.duration && `${d.duration.toLowerCase()} na água`].filter(Boolean).join(' · ')
    text(ctx, details, left, card.y + 84 * u, `600 ${13 * u}px ${MANROPE}`, { alpha: 0.9 })
    if (d.score) text(ctx, `Nota dos juízes: ${d.score}`, left, card.y + 112 * u, `800 ${14 * u}px ${MANROPE}`, { color: '#7dd3fc' })
  },
}

/** 3. Foto emoldurada ("polaroid") sobre o degradê céu e mar do ícone. */
const polaroid: StoryLayout = {
  id: 'polaroid',
  name: 'Polaroid',
  draw(ctx, d, a, crop, H) {
    shade(ctx, [[0, SKY], [0.55, '#0369a1'], [1, NAVY]], full(H))
    const brand = 'Sá Surf Waves'
    ctx.font = `800 ${13 * u}px ${MANROPE}`
    const bw = 30 * u + 8 * u + ctx.measureText(brand).width
    logo(ctx, a.logo, (STORY_W - bw) / 2, 22 * u, 30 * u)
    text(ctx, brand, (STORY_W - bw) / 2 + 38 * u, 42 * u, `800 ${13 * u}px ${MANROPE}`)

    const frame = { x: 22 * u, y: 72 * u, w: STORY_W - 44 * u, h: H - 200 * u }
    ctx.save()
    ctx.translate(frame.x + frame.w / 2, frame.y + frame.h / 2)
    ctx.rotate((-2 * Math.PI) / 180)
    ctx.translate(-(frame.x + frame.w / 2), -(frame.y + frame.h / 2))
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 30 * u
    ctx.shadowOffsetY = 10 * u
    ctx.fillStyle = '#fff'
    ctx.fillRect(frame.x, frame.y, frame.w, frame.h)
    ctx.shadowColor = 'transparent'
    photo(ctx, a.photo, { x: frame.x + 8 * u, y: frame.y + 8 * u, w: frame.w - 16 * u, h: frame.h - 16 * u }, crop)
    ctx.restore()

    const title = d.height ? `${d.spot} · ${d.height} m` : d.spot
    text(ctx, title, STORY_W / 2, H - 70 * u, `700 ${fit(ctx, title, OUTFIT, 700, 28 * u, 320 * u)}px ${OUTFIT}`, { align: 'center' })
    const line = [d.day, d.hour, d.wind, d.score && `nota ${d.score}`].filter(Boolean).join(' · ')
    text(ctx, line, STORY_W / 2, H - 48 * u, `600 ${13 * u}px ${MANROPE}`, { align: 'center', alpha: 0.85 })
  },
}

/** 4. Minimalista: moldura fina, a altura grande e uma linha de texto. */
const minimal: StoryLayout = {
  id: 'minimalista',
  name: 'Minimalista',
  draw(ctx, d, a, crop, H) {
    photo(ctx, a.photo, full(H), crop)
    shade(ctx, [[0.55, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.85)']], full(H))
    roundRect(ctx, { x: 10 * u, y: 10 * u, w: STORY_W - 20 * u, h: H - 20 * u }, 16 * u)
    ctx.lineWidth = 2 * u
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.stroke()
    if (d.height) text(ctx, `${d.height} m`, 24 * u, H - 50 * u, `700 ${44 * u}px ${OUTFIT}`)
    const line = [d.spot, d.day, d.hour, d.wind].filter(Boolean).join(' · ')
    // Até antes da logo: pico de nome comprido diminui a letra em vez de passar por baixo dela.
    text(ctx, line, 24 * u, H - 28 * u, `700 ${fit(ctx, line, MANROPE, 700, 14 * u, STORY_W - 100 * u)}px ${MANROPE}`)
    logo(ctx, a.logo, STORY_W - 60 * u, H - 62 * u, 32 * u)
  },
}

/** 6. Número gigante, estilo capa de revista: a altura enorme só no contorno. */
const magazine: StoryLayout = {
  id: 'revista',
  name: 'Revista',
  draw(ctx, d, a, crop, H) {
    photo(ctx, a.photo, full(H), crop)
    shade(ctx, [[0, 'rgba(2,11,20,0.55)'], [0.4, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.65)']], full(H))
    const top = `${d.spot} · ${d.date.slice(0, 5)}`.toUpperCase()
    text(ctx, top, 18 * u, 36 * u, `600 ${fit(ctx, top, OUTFIT, 600, 14 * u, 250 * u)}px ${OUTFIT}`, { spacing: 4 * u })
    text(ctx, d.height ?? '—', 10 * u, H - 76 * u, `900 ${150 * u}px ${OUTFIT}`, { stroke: 2.5 * u })
    const line = ['METROS', upper(d.wind), d.period?.toUpperCase()].filter((v) => v && v !== '—').join(' · ')
    text(ctx, line, 18 * u, H - 46 * u, `700 ${15 * u}px ${OUTFIT}`, { spacing: 3 * u })
    if (d.duration) text(ctx, `${d.duration} NA ÁGUA`, 18 * u, H - 24 * u, `700 ${12 * u}px ${OUTFIT}`, { spacing: 3 * u, alpha: 0.8 })
    logo(ctx, a.logo, STORY_W - 52 * u, H - 56 * u, 32 * u)
  },
}

/** Faixa de números com linhas finas entre eles (relatório da sessão). */
function statsRow(ctx: CanvasRenderingContext2D, items: [string, string, string?][], x: number, y: number, width: number) {
  const col = width / items.length
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.fillRect(x, y, width, 1 * u)
  ctx.fillRect(x, y + 52 * u, width, 1 * u)
  items.forEach(([label, value, color], i) => {
    const cx = x + i * col + (i === 0 ? 0 : 10 * u)
    if (i > 0) ctx.fillRect(x + i * col, y, 1 * u, 52 * u)
    text(ctx, label, cx, y + 17 * u, `800 ${10 * u}px ${MANROPE}`, { spacing: 1.5 * u, alpha: 0.72 })
    text(ctx, value, cx, y + 44 * u, `400 ${fit(ctx, value, BEBAS, 400, 28 * u, col - 14 * u)}px ${BEBAS}`, { color })
  })
}

/** 12. Relatório da sessão: o pico enorme, seu nome e uma faixa com tempo, altura, vento e nota. */
const report: StoryLayout = {
  id: 'relatorio',
  name: 'Relatório',
  draw(ctx, d, a, crop, H) {
    photo(ctx, a.photo, full(H), crop)
    shade(ctx, [[0, 'rgba(2,11,20,0.45)'], [0.18, 'rgba(2,11,20,0)'], [0.42, 'rgba(2,11,20,0)'], [0.7, 'rgba(2,11,20,0.9)'], [1, '#020b14']], full(H))
    logo(ctx, a.logo, 22 * u, 22 * u, 36 * u)
    text(ctx, 'SESSÃO', STORY_W - 22 * u, 36 * u, `800 ${11 * u}px ${MANROPE}`, { align: 'right', spacing: 2 * u, alpha: 0.85 })
    text(ctx, `${d.date} · ${d.hour.toUpperCase()}`, STORY_W - 22 * u, 52 * u, `800 ${11 * u}px ${MANROPE}`, { align: 'right', spacing: 2 * u, alpha: 0.85 })

    const left = 22 * u
    const width = STORY_W - 44 * u
    text(ctx, 'SÁ SURF WAVES · SESSION REPORT', left, H - 196 * u, `800 ${10 * u}px ${MANROPE}`, { color: SKY, spacing: 1.6 * u })
    const spot = d.spot.toUpperCase()
    text(ctx, spot, left, H - 128 * u, `400 ${fit(ctx, spot, BEBAS, 400, 84 * u, width)}px ${BEBAS}`)
    const name = `${d.firstName} ${d.lastName}`.trim().toUpperCase()
    text(ctx, name, left, H - 98 * u, `400 ${fit(ctx, name, BEBAS, 400, 30 * u, width)}px ${BEBAS}`, { alpha: 0.92 })
    statsRow(ctx, [['TEMPO', dash(d.duration)], ['ALTURA', d.height ? `${d.height} M` : '—'], ['VENTO', upper(d.wind)], ['NOTA', dash(d.score), SKY]], left, H - 80 * u, width)
  },
}

/** 12c. Números grandes empilhados na lateral direita, como um placar; pico e nome embaixo. */
const scoreboard: StoryLayout = {
  id: 'placar',
  name: 'Placar',
  draw(ctx, d, a, crop, H) {
    photo(ctx, a.photo, full(H), crop)
    shade(ctx, [[0.5, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.75)']], full(H), true)
    shade(ctx, [[0, 'rgba(2,11,20,0.4)'], [0.2, 'rgba(2,11,20,0)'], [0.55, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.9)']], full(H))
    logo(ctx, a.logo, 22 * u, 22 * u, 36 * u)

    const right = STORY_W - 22 * u
    const stats: [string, string, string?][] = [
      ['TEMPO', dash(d.duration)],
      ['ALTURA', d.height ? `${d.height} M` : '—'],
      ['VENTO', upper(d.wind)],
      ['NOTA', dash(d.score), SKY],
    ]
    const compact = H < STORY_H
    stats.forEach(([label, value, color], i) => {
      const y = (compact ? 34 : 120) * u + i * (compact ? 52 : 66) * u
      text(ctx, label, right, y, `800 ${10 * u}px ${MANROPE}`, { align: 'right', spacing: 1.6 * u, alpha: 0.72 })
      text(ctx, value, right, y + (compact ? 31 : 38) * u, `400 ${(compact ? 32 : 40) * u}px ${BEBAS}`, { align: 'right', color })
    })

    const left = 22 * u
    const width = STORY_W - 44 * u
    text(ctx, `SESSION REPORT · ${d.date}`, left, H - 128 * u, `800 ${10 * u}px ${MANROPE}`, { color: SKY, spacing: 1.6 * u })
    const spot = d.spot.toUpperCase()
    text(ctx, spot, left, H - 58 * u, `400 ${fit(ctx, spot, BEBAS, 400, 84 * u, width)}px ${BEBAS}`)
    const name = `${d.firstName} ${d.lastName}`.trim().toUpperCase()
    text(ctx, name, left, H - 28 * u, `400 ${fit(ctx, name, BEBAS, 400, 28 * u, width)}px ${BEBAS}`, { alpha: 0.9 })
  },
}

/** 13. "Valeu a queda!": pico, tempo na água e mar empilhados no meio da foto, uma onda azul e a frase. */
const thanks: StoryLayout = {
  id: 'valeu',
  name: 'Valeu a queda',
  draw(ctx, d, a, crop, H) {
    photo(ctx, a.photo, full(H), crop)
    // Escurece a foto por igual (mais no meio, onde fica o texto) para ler em qualquer foto.
    ctx.fillStyle = 'rgba(2,11,20,0.35)'
    ctx.fillRect(0, 0, STORY_W, H)
    const glow = ctx.createRadialGradient(STORY_W / 2, H / 2, 0, STORY_W / 2, H / 2, 260 * u)
    glow.addColorStop(0, 'rgba(2,11,20,0.45)')
    glow.addColorStop(1, 'rgba(2,11,20,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, STORY_W, H)

    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 6 * u
    const cx = STORY_W / 2
    const items: [string, string][] = [
      ['Pico', d.spot],
      ['Tempo na água', dash(d.durationLong)],
      ['Mar', d.height ? `${d.height} m` : '—'],
    ]
    let y = H / 2 - 150 * u
    for (const [label, value] of items) {
      text(ctx, label, cx, y, `700 ${13 * u}px ${MANROPE}`, { align: 'center', alpha: 0.85 })
      text(ctx, value, cx, y + 36 * u, `700 ${fit(ctx, value, OUTFIT, 700, 34 * u, 300 * u)}px ${OUTFIT}`, { align: 'center' })
      y += 76 * u
    }

    // Onda desenhada (no lugar do "trajeto" dos apps de corrida).
    const wy = y - 6 * u
    ctx.beginPath()
    ctx.moveTo(cx - 62 * u, wy + 8 * u)
    ctx.bezierCurveTo(cx - 48 * u, wy - 9 * u, cx - 34 * u, wy - 9 * u, cx - 20 * u, wy + 5 * u)
    ctx.bezierCurveTo(cx - 6 * u, wy + 18 * u, cx + 8 * u, wy + 18 * u, cx + 22 * u, wy + 2 * u)
    ctx.bezierCurveTo(cx + 36 * u, wy - 12 * u, cx + 50 * u, wy - 10 * u, cx + 62 * u, wy + 4 * u)
    ctx.lineWidth = 4 * u
    ctx.lineCap = 'round'
    ctx.strokeStyle = SKY
    ctx.stroke()

    text(ctx, 'Valeu a queda!', cx, wy + 56 * u, `800 ${22 * u}px ${OUTFIT}`, { align: 'center' })
    text(ctx, 'SÁ SURF WAVES', cx, wy + 78 * u, `800 ${10 * u}px ${MANROPE}`, { align: 'center', spacing: 2.5 * u, alpha: 0.85 })
    ctx.restore()
  },
}

// ---------- conquista ----------

/** A onda do selo (a mesma do AchievementBadge), no sistema de coordenadas de 66 × 56. */
const WAVE = 'M3 46 C 15 45, 24 37, 32 27 C 39 18, 47 13, 55 15 C 59 16, 61 19, 59 21 C 52 19, 45 24, 45 32 C 45 40, 53 45, 62 43 C 54 51, 39 52, 31 45 C 22 51, 11 51, 3 46 Z'

/** Desenha com o brilho neon azul (duas passadas de sombra: uma larga e uma perto). */
function neon(ctx: CanvasRenderingContext2D, scale: number, draw: () => void) {
  for (const blur of [14, 5]) {
    ctx.save()
    ctx.shadowColor = '#0ea5e9'
    ctx.shadowBlur = blur * scale
    draw()
    ctx.restore()
  }
  draw()
}

/** Selo de conquista em (x, y) com largura `size`: igual ao do app (onda com número em cima, ou onda no círculo). */
function badge(ctx: CanvasRenderingContext2D, b: StoryBadge, x: number, y: number, size: number) {
  const wave = new Path2D(WAVE)
  ctx.save()
  if (b.style === 'wave') {
    const s = size / 66
    ctx.translate(x, y + 14 * s)
    ctx.scale(s, s)
    neon(ctx, s, () => {
      ctx.fillStyle = '#7dd3fc'
      ctx.fill(wave)
    })
    ctx.font = `400 22px ${BEBAS}`
    ctx.textAlign = 'center'
    neon(ctx, s, () => {
      ctx.fillStyle = '#fff'
      ctx.fillText(b.text, 33, 4)
    })
  } else {
    const s = size / 64
    ctx.translate(x, y)
    ctx.scale(s, s)
    neon(ctx, s, () => {
      ctx.beginPath()
      ctx.arc(32, 32, 29, 0, Math.PI * 2)
      ctx.fillStyle = NAVY
      ctx.fill()
      ctx.lineWidth = 1.8
      ctx.strokeStyle = SKY
      ctx.stroke()
    })
    ctx.save()
    ctx.translate(13, 9)
    ctx.scale(0.58, 0.58)
    neon(ctx, s * 0.58, () => {
      ctx.fillStyle = '#7dd3fc'
      ctx.fill(wave)
    })
    ctx.restore()
    ctx.font = `400 ${b.text.length > 3 ? 11 : 14}px ${BEBAS}`
    ctx.textAlign = 'center'
    neon(ctx, s, () => {
      ctx.fillStyle = '#fff'
      ctx.fillText(b.text, 32, 52)
    })
  }
  ctx.restore()
}

/** Conquista (opção 4): o selo novo em destaque e, embaixo, a coleção dos selos já conquistados. */
export const ACHIEVEMENT_LAYOUT: StoryLayout = {
  id: 'conquista',
  name: 'Conquista',
  draw(ctx, d, a, crop, H) {
    const info = d.achievement
    photo(ctx, a.photo, full(H), crop)
    shade(ctx, [[0, 'rgba(2,11,20,0.35)'], [0.6, 'rgba(2,11,20,0.92)'], [1, 'rgba(2,11,20,0.95)']], full(H))
    if (!info) return
    const compact = H < STORY_H
    const cx = STORY_W / 2
    const top = (compact ? 36 : 104) * u

    text(ctx, 'NOVA CONQUISTA', cx, top, `800 ${11 * u}px ${MANROPE}`, { align: 'center', color: '#7dd3fc', spacing: 3 * u })
    const size = (compact ? 120 : 150) * u
    badge(ctx, info.badge, cx - size / 2, top + 14 * u, size)
    const title = `${info.title}!`
    const titleY = top + 14 * u + size * (info.badge.style === 'wave' ? 0.95 : 1.05) + 34 * u
    text(ctx, title, cx, titleY, `700 ${fit(ctx, title, OUTFIT, 700, 30 * u, 320 * u)}px ${OUTFIT}`, { align: 'center' })
    text(ctx, `${d.spot} · ${d.date}`, cx, titleY + 22 * u, `600 ${13 * u}px ${MANROPE}`, { align: 'center', alpha: 0.85 })

    // Coleção: os selos já conquistados (até 7), e quantos de quantos.
    const mini = 40 * u
    const shown = info.collection.slice(-7)
    const gap = 6 * u
    const rowW = shown.length * mini + (shown.length - 1) * gap
    const rowY = H - 102 * u
    text(ctx, `MINHA COLEÇÃO · ${info.unlocked} DE ${info.total}`, cx, rowY - 12 * u, `800 ${10 * u}px ${MANROPE}`, { align: 'center', spacing: 2 * u, alpha: 0.75 })
    shown.forEach((b, i) => badge(ctx, b, cx - rowW / 2 + i * (mini + gap), rowY, mini))

    // Marca embaixo
    ctx.font = `800 ${11 * u}px ${MANROPE}`
    const brand = 'SÁ SURF WAVES'
    const bw = 26 * u + 8 * u + ctx.measureText(brand).width + brand.length * 2.4 * u
    logo(ctx, a.logo, cx - bw / 2, H - 42 * u, 26 * u)
    text(ctx, brand, cx - bw / 2 + 34 * u, H - 24 * u, `800 ${11 * u}px ${MANROPE}`, { spacing: 2.4 * u })
  },
}

// ---------- resumo (mês, ano ou tudo) ----------

/** O que a imagem do resumo escreve. */
export interface SummaryStory {
  /** "MEU MÊS NO MAR", "MEU ANO NO MAR", "MINHA HISTÓRIA NO MAR" */
  label: string
  /** "DEZEMBRO", "2026", "DESDE 2024" */
  title: string
  /** "2026 · NICOLAS SÁ PERIS" */
  subtitle: string
  stats: [string, string][]
}

/** Resumo (C1): números grandes sobre a foto da maior onda do período; logo só no canto de baixo, à direita. */
export function drawSummary(ctx: CanvasRenderingContext2D, s: SummaryStory, a: StoryAssets, crop: Crop, H: number) {
  photo(ctx, a.photo, full(H), crop)
  shade(ctx, [[0, 'rgba(2,11,20,0.4)'], [0.58, 'rgba(2,11,20,0.92)'], [1, 'rgba(2,11,20,0.95)']], full(H))
  const compact = H < STORY_H
  const left = 22 * u
  const width = STORY_W - 44 * u
  const top = (compact ? 34 : 70) * u

  text(ctx, s.label, left, top, `800 ${11 * u}px ${MANROPE}`, { color: SKY, spacing: 2.2 * u })
  const titleSize = fit(ctx, s.title, BEBAS, 400, (compact ? 76 : 88) * u, width)
  text(ctx, s.title, left, top + 10 * u + titleSize * 0.85, `400 ${titleSize}px ${BEBAS}`)
  text(ctx, s.subtitle, left, top + 10 * u + titleSize * 0.85 + 30 * u, `400 ${fit(ctx, s.subtitle, BEBAS, 400, 30 * u, width)}px ${BEBAS}`, { alpha: 0.8 })

  // 4 números em 2 colunas, embaixo; o último (maior onda) em azul.
  const colW = width / 2
  const rowH = 68 * u
  const baseY = H - (compact ? 40 : 66) * u - rowH
  s.stats.forEach(([value, label], i) => {
    const x = left + (i % 2) * colW
    const y = baseY + Math.floor(i / 2) * rowH
    text(ctx, value, x, y, `400 ${44 * u}px ${BEBAS}`, { color: i === 3 ? SKY : '#fff' })
    text(ctx, label, x, y + 16 * u, `800 ${10 * u}px ${MANROPE}`, { spacing: 1.8 * u, alpha: 0.72 })
  })

  logo(ctx, a.logo, STORY_W - 52 * u, H - 52 * u, 32 * u)
}

/** Na ordem em que aparecem para escolher. */
export const STORY_LAYOUTS: StoryLayout[] = [scoreboard, report, thanks, seaCard, magazine, polaroid, minimal]

/** As fontes precisam estar carregadas antes de desenhar no canvas (senão sai na fonte padrão). */
export function loadStoryFonts() {
  return Promise.all([
    document.fonts.load(`400 40px ${BEBAS}`),
    document.fonts.load(`700 40px ${OUTFIT}`),
    document.fonts.load(`900 40px ${OUTFIT}`),
    document.fonts.load(`800 40px ${MANROPE}`),
  ])
}
