import type { Crop } from './crop'
import { BEBAS, dash, fit, full, logo, MANROPE, OUTFIT, photo, shade, SKY, STORY_H, STORY_W, text, u, upper, type StoryAssets } from './layouts'
import type { StoryData } from './storyData'

/** Story animado: sempre em pé (9:16), 6 segundos, sem som. */
export const VIDEO_SECONDS = 6
const H = STORY_H

/** Uma animação: desenha o quadro do instante t (0 = começo, 1 = fim). No fim tudo está na tela. */
export interface AnimatedLayout {
  id: string
  name: string
  draw(ctx: CanvasRenderingContext2D, t: number, data: StoryData, assets: StoryAssets, crop: Crop): void
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3)
/** Quanto já "entrou" (0 a 1) um elemento que começa em `start` e leva `dur` (em fração dos 6 s). */
const enter = (t: number, start: number, dur = 0.12) => ease((t - start) / dur)

/** Desenha algo entrando: aparece e sobe um pouco. */
function rising(ctx: CanvasRenderingContext2D, p: number, draw: () => void) {
  if (p <= 0) return
  ctx.save()
  ctx.globalAlpha = p
  ctx.translate(0, (1 - p) * 16 * u)
  draw()
  ctx.restore()
}

/** "0,7" → 0.7 (null se não for número). */
const toNumber = (v: string | null) => (v == null ? null : Number(v.replace(',', '.')))
const decimals = (v: string | null) => (v?.split(',')[1]?.length ?? 0)
const formatCount = (n: number, d: number) => n.toFixed(d).replace('.', ',')
/** 135 → "2H15" (contando os minutos). */
const formatMinutes = (m: number) => {
  const h = Math.floor(m / 60)
  const mm = Math.round(m % 60)
  return h === 0 ? `${mm}MIN` : mm === 0 ? `${h}H` : `${h}H${String(mm).padStart(2, '0')}`
}

/** Foto com zoom extra (o ajuste da pessoa continua valendo). */
const zoomed = (crop: Crop, factor: number): Crop => ({ ...crop, zoom: crop.zoom * factor })

/** Foto desfocada sem filtro de canvas (o iPhone não tem): desenha pequena num rascunho e amplia. */
let blurCanvas: HTMLCanvasElement | null = null
function blurredPhoto(ctx: CanvasRenderingContext2D, assets: StoryAssets, crop: Crop, amount: number) {
  if (amount < 0.02) return photo(ctx, assets.photo, full(H), crop)
  const scale = 1 / (1 + amount * 24)
  blurCanvas ??= document.createElement('canvas')
  blurCanvas.width = Math.max(8, Math.round(STORY_W * scale))
  blurCanvas.height = Math.max(8, Math.round(H * scale))
  const small = blurCanvas.getContext('2d')
  if (!small) return photo(ctx, assets.photo, full(H), crop)
  small.setTransform(scale, 0, 0, scale, 0, 0)
  photo(small, assets.photo, full(H), crop)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(blurCanvas, 0, 0, STORY_W, H)
  ctx.restore()
}

// ---------- 1. Zoom lento + números aparecendo ----------
const zoomNumbers: AnimatedLayout = {
  id: 'zoom',
  name: 'Zoom + números',
  draw(ctx, t, d, a, crop) {
    photo(ctx, a.photo, full(H), zoomed(crop, 1 + 0.12 * ease(t)))
    shade(ctx, [[0.45, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.75)']], full(H), true)
    shade(ctx, [[0, 'rgba(2,11,20,0.35)'], [0.25, 'rgba(2,11,20,0)'], [0.55, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.9)']], full(H))
    logo(ctx, a.logo, 22 * u, 22 * u, 36 * u)

    const right = STORY_W - 22 * u
    const stats: [string, string, string?][] = [
      ['TEMPO', dash(d.duration)],
      ['ALTURA', d.height ? `${d.height} M` : '—'],
      ['VENTO', upper(d.wind)],
      ['NOTA', dash(d.score), SKY],
    ]
    stats.forEach(([label, value, color], i) =>
      rising(ctx, enter(t, 0.08 + 0.06 * i), () => {
        const y = 120 * u + i * 66 * u
        text(ctx, label, right, y, `800 ${10 * u}px ${MANROPE}`, { align: 'right', spacing: 1.6 * u, alpha: 0.72 })
        text(ctx, value, right, y + 38 * u, `400 ${40 * u}px ${BEBAS}`, { align: 'right', color })
      }),
    )
    rising(ctx, enter(t, 0.36, 0.14), () => {
      const left = 22 * u
      const width = STORY_W - 44 * u
      text(ctx, `SESSION REPORT · ${d.date}`, left, H - 128 * u, `800 ${10 * u}px ${MANROPE}`, { color: SKY, spacing: 1.6 * u })
      const spot = d.spot.toUpperCase()
      text(ctx, spot, left, H - 58 * u, `400 ${fit(ctx, spot, BEBAS, 400, 84 * u, width)}px ${BEBAS}`)
      const name = `${d.firstName} ${d.lastName}`.trim().toUpperCase()
      text(ctx, name, left, H - 28 * u, `400 ${fit(ctx, name, BEBAS, 400, 28 * u, width)}px ${BEBAS}`, { alpha: 0.9 })
    })
  },
}

// ---------- 2. Onda se desenhando ("Valeu a queda!") ----------
const waveDrawing: AnimatedLayout = {
  id: 'onda',
  name: 'Onda se desenhando',
  draw(ctx, t, d, a, crop) {
    photo(ctx, a.photo, full(H), crop)
    ctx.fillStyle = 'rgba(2,11,20,0.45)'
    ctx.fillRect(0, 0, STORY_W, H)
    const cx = STORY_W / 2
    const items: [string, string][] = [
      ['Pico', d.spot],
      ['Tempo na água', dash(d.durationLong)],
      ['Mar', d.height ? `${d.height} m` : '—'],
    ]
    let y = H / 2 - 150 * u
    items.forEach(([label, value], i) => {
      const baseY = y
      rising(ctx, enter(t, 0.06 + 0.08 * i), () => {
        text(ctx, label, cx, baseY, `700 ${13 * u}px ${MANROPE}`, { align: 'center', alpha: 0.85 })
        text(ctx, value, cx, baseY + 36 * u, `700 ${fit(ctx, value, OUTFIT, 700, 34 * u, 300 * u)}px ${OUTFIT}`, { align: 'center' })
      })
      y += 76 * u
    })

    // A onda azul vai sendo desenhada (traço revelado aos poucos).
    const p = ease((t - 0.32) / 0.3)
    if (p > 0) {
      const wy = y - 6 * u
      const length = 170 * u
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(cx - 62 * u, wy + 8 * u)
      ctx.bezierCurveTo(cx - 48 * u, wy - 9 * u, cx - 34 * u, wy - 9 * u, cx - 20 * u, wy + 5 * u)
      ctx.bezierCurveTo(cx - 6 * u, wy + 18 * u, cx + 8 * u, wy + 18 * u, cx + 22 * u, wy + 2 * u)
      ctx.bezierCurveTo(cx + 36 * u, wy - 12 * u, cx + 50 * u, wy - 10 * u, cx + 62 * u, wy + 4 * u)
      ctx.setLineDash([length, length])
      ctx.lineDashOffset = length * (1 - p)
      ctx.lineWidth = 4 * u
      ctx.lineCap = 'round'
      ctx.strokeStyle = SKY
      ctx.shadowColor = SKY
      ctx.shadowBlur = 14 * u
      ctx.stroke()
      ctx.restore()
    }
    rising(ctx, enter(t, 0.62), () => text(ctx, 'Valeu a queda!', cx, y + 50 * u, `800 ${22 * u}px ${OUTFIT}`, { align: 'center' }))
    rising(ctx, enter(t, 0.7), () => logo(ctx, a.logo, STORY_W - 52 * u, H - 52 * u, 32 * u))
  },
}

// ---------- 5. Foco + números contando ----------
const focusCount: AnimatedLayout = {
  id: 'foco',
  name: 'Foco + contador',
  draw(ctx, t, d, a, crop) {
    const focus = ease((t - 0.04) / 0.45)
    blurredPhoto(ctx, a, zoomed(crop, 1.15 - 0.15 * focus), 1 - focus)
    ctx.fillStyle = `rgba(2,11,20,${0.5 - 0.22 * focus})`
    ctx.fillRect(0, 0, STORY_W, H)

    const cx = STORY_W / 2
    const count = ease((t - 0.12) / 0.4)
    text(ctx, `${d.spot} · ${d.date.slice(0, 5)}`.toUpperCase(), cx, H / 2 - 120 * u, `800 ${11 * u}px ${MANROPE}`, { align: 'center', color: SKY, spacing: 2.4 * u })

    const height = toNumber(d.height)
    const big = height == null ? '—' : formatCount(height * count, decimals(d.height) || 1)
    ctx.font = `400 ${146 * u}px ${BEBAS}`
    const bigW = ctx.measureText(big).width
    ctx.font = `400 ${46 * u}px ${BEBAS}`
    const unitW = height == null ? 0 : ctx.measureText(' M').width
    const startX = cx - (bigW + unitW) / 2
    text(ctx, big, startX, H / 2 + 30 * u, `400 ${146 * u}px ${BEBAS}`)
    if (height != null) text(ctx, ' M', startX + bigW, H / 2 + 30 * u, `400 ${46 * u}px ${BEBAS}`, { alpha: 0.85 })

    const score = toNumber(d.score)
    const row: [string, string, string?][] = [
      [d.minutes ? formatMinutes(d.minutes * count) : '—', 'NA ÁGUA'],
      [score == null ? '—' : formatCount(score * count, decimals(d.score)), 'NOTA', SKY],
    ]
    row.forEach(([value, label, color], i) => {
      const x = cx + (i === 0 ? -60 : 60) * u
      text(ctx, value, x, H / 2 + 96 * u, `400 ${40 * u}px ${BEBAS}`, { align: 'center', color })
      text(ctx, label, x, H / 2 + 114 * u, `800 ${10 * u}px ${MANROPE}`, { align: 'center', spacing: 1.8 * u, alpha: 0.75 })
    })
    logo(ctx, a.logo, STORY_W - 52 * u, H - 52 * u, 32 * u)
  },
}

// ---------- 8. Faixa de placar correndo ----------
const ticker: AnimatedLayout = {
  id: 'faixa',
  name: 'Faixa de placar',
  draw(ctx, t, d, a, crop) {
    photo(ctx, a.photo, full(H), zoomed(crop, 1.18 - 0.18 * ease(t)))
    shade(ctx, [[0, 'rgba(2,11,20,0.3)'], [0.2, 'rgba(2,11,20,0)'], [0.55, 'rgba(2,11,20,0)'], [1, 'rgba(2,11,20,0.85)']], full(H))
    logo(ctx, a.logo, 22 * u, 22 * u, 36 * u)

    rising(ctx, enter(t, 0.1, 0.16), () => {
      const left = 22 * u
      const spot = d.spot.toUpperCase()
      text(ctx, spot, left, H - 104 * u, `400 ${fit(ctx, spot, BEBAS, 400, 72 * u, STORY_W - 44 * u)}px ${BEBAS}`)
      text(ctx, `${d.date} · ${d.firstName} ${d.lastName}`.toUpperCase(), left, H - 86 * u, `800 ${10 * u}px ${MANROPE}`, { spacing: 1.8 * u, alpha: 0.8 })
    })

    // Faixa azul com os números passando da direita para a esquerda (sem emenda).
    const bandY = H - 64 * u
    const bandH = 36 * u
    ctx.fillStyle = '#0ea5e9'
    ctx.fillRect(0, bandY, STORY_W, bandH)
    const parts = [d.height && `${d.height} M`, d.durationLong && `${d.durationLong.toUpperCase()} NA ÁGUA`, d.wind && `VENTO ${d.wind.toUpperCase()}`, d.score && `NOTA ${d.score}`]
      .filter(Boolean)
      .join('   •   ')
    const unit = `${parts}   •   `
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, bandY, STORY_W, bandH)
    ctx.clip()
    ctx.font = `400 ${24 * u}px ${BEBAS}`
    const unitW = ctx.measureText(unit).width
    let x = -((t * 1.4 * unitW) % unitW)
    while (x < STORY_W) {
      text(ctx, unit, x, bandY + 26 * u, `400 ${24 * u}px ${BEBAS}`)
      x += unitW
    }
    ctx.restore()
  },
}

export const ANIMATED_LAYOUTS: AnimatedLayout[] = [zoomNumbers, waveDrawing, focusCount, ticker]

/** Desenha um quadro num canvas de qualquer tamanho (a conta é sempre em 1080 × 1920). */
export function drawFrame(canvas: HTMLCanvasElement, layout: AnimatedLayout, t: number, data: StoryData, assets: StoryAssets, crop: Crop) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(canvas.width / STORY_W, 0, 0, canvas.height / H, 0, 0)
  ctx.clearRect(0, 0, STORY_W, H)
  layout.draw(ctx, t, data, assets, crop)
}

/** Formato de vídeo que o navegador sabe gravar (MP4 no iPhone, que o Instagram aceita; WebM no Chrome). */
function videoType() {
  if (typeof MediaRecorder === 'undefined') return null
  return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) ?? null
}

export const canRecordVideo = () => videoType() !== null && typeof HTMLCanvasElement.prototype.captureStream === 'function'

/**
 * Grava a animação como vídeo no próprio aparelho: desenha os quadros por 6 segundos num canvas e o navegador grava
 * (leva o tempo real do vídeo; a tela precisa ficar aberta). 720 × 1280, 30 quadros por segundo.
 */
export function recordVideo(layout: AnimatedLayout, data: StoryData, assets: StoryAssets, crop: Crop, onProgress: (p: number) => void) {
  return new Promise<File>((resolve, reject) => {
    const type = videoType()
    if (!type) return reject(new Error('Este navegador não grava vídeo.'))
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 1280
    // Fica no documento (alguns navegadores só gravam canvas que está na página), mas invisível.
    canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'
    document.body.append(canvas)
    drawFrame(canvas, layout, 0, data, assets, crop)

    const stream = canvas.captureStream(30)
    // Pede cada quadro explicitamente quando o navegador permite (mais confiável do que esperar ele perceber a mudança).
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void }
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 })
    let timer: ReturnType<typeof setInterval> | undefined
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data)
    // Segurança: se o navegador não entregar o vídeo em 20 s, desiste com um aviso em vez de ficar carregando.
    const giveUp = setTimeout(() => {
      clearInterval(timer)
      if (recorder.state !== 'inactive') recorder.stop()
      canvas.remove()
      reject(new Error('Não foi possível gravar o vídeo neste aparelho.'))
    }, (VIDEO_SECONDS + 14) * 1000)
    recorder.onstop = () => {
      clearTimeout(giveUp)
      canvas.remove()
      stream.getTracks().forEach((track) => track.stop())
      if (chunks.length === 0) return reject(new Error('Não foi possível gravar o vídeo neste aparelho.'))
      const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm'
      resolve(new File([new Blob(chunks, { type: type.split(';')[0] })], `sa-surf-waves-${layout.id}.${ext}`, { type: type.split(';')[0] }))
    }
    recorder.onerror = () => {
      canvas.remove()
      reject(new Error('Não foi possível gravar o vídeo.'))
    }

    recorder.start(250)
    // Relógio próprio (30 quadros por segundo) em vez de requestAnimationFrame, que para quando a tela não redesenha.
    const started = performance.now()
    timer = setInterval(() => {
      const t = Math.min(1, (performance.now() - started) / (VIDEO_SECONDS * 1000))
      drawFrame(canvas, layout, t, data, assets, crop)
      track.requestFrame?.()
      onProgress(t)
      if (t >= 1) {
        clearInterval(timer)
        setTimeout(() => recorder.stop(), 200) // segura o último quadro um instante
      }
    }, 1000 / 30)
  })
}
