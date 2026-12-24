/**
 * Como a foto entra no quadro do story: "preencher" (cobre o quadro todo, cortando o que sobra), mais o zoom e o
 * arraste da pessoa. dx/dy = quanto o centro da foto andou, em fração do tamanho do quadro (0 = centralizada).
 */
export interface Crop {
  zoom: number
  dx: number
  dy: number
}

export const START_CROP: Crop = { zoom: 1, dx: 0, dy: 0 }
export const MAX_ZOOM = 3

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Tamanho e posição da foto desenhada no quadro (já sem deixar buraco: a foto sempre cobre o quadro). */
export function coverPlacement(imageW: number, imageH: number, rect: Rect, crop: Crop) {
  const scale = Math.max(rect.w / imageW, rect.h / imageH) * crop.zoom
  const w = imageW * scale
  const h = imageH * scale
  const x = rect.x + rect.w / 2 + crop.dx * rect.w - w / 2
  const y = rect.y + rect.h / 2 + crop.dy * rect.h - h / 2
  return {
    w,
    h,
    x: Math.min(rect.x, Math.max(rect.x + rect.w - w, x)),
    y: Math.min(rect.y, Math.max(rect.y + rect.h - h, y)),
  }
}

/** Limita o arraste e o zoom para a foto nunca deixar parte do quadro vazia. */
export function clampCrop(imageW: number, imageH: number, frameW: number, frameH: number, crop: Crop): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom))
  const scale = Math.max(frameW / imageW, frameH / imageH) * zoom
  const maxDx = (imageW * scale - frameW) / 2 / frameW
  const maxDy = (imageH * scale - frameH) / 2 / frameH
  return {
    zoom,
    dx: Math.min(maxDx, Math.max(-maxDx, crop.dx)),
    dy: Math.min(maxDy, Math.max(-maxDy, crop.dy)),
  }
}
