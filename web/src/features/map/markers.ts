import { formatNumber } from '../forecast/forecastFormat'
import type { Spot } from '../spots/useSpots'

const SVG_NS = 'http://www.w3.org/2000/svg'

const WAVES_ICON =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>'

/** Cria o marcador de um pico. O nome entra por textContent (nunca innerHTML) para evitar XSS. */
export function createMarkerElement(spot: Spot, onSelect: (slug: string) => void): HTMLElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'spot-marker'
  button.dataset.slug = spot.slug
  button.setAttribute('aria-label', `Ver ${spot.name}`)

  // Camada das direções (swell e vento), atrás do círculo.
  const dirs = document.createElementNS(SVG_NS, 'svg')
  dirs.setAttribute('class', 'spot-marker__dirs')
  dirs.setAttribute('viewBox', '-75 -75 150 150')
  dirs.setAttribute('aria-hidden', 'true')

  const dot = document.createElement('span')
  dot.className = 'spot-marker__dot'
  setMarkerValue(dot, null)

  const label = document.createElement('span')
  label.className = 'spot-marker__label'
  label.textContent = spot.name

  button.append(dirs, dot, label)
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onSelect(spot.slug)
  })
  return button
}

/** Mostra a altura da onda dentro do círculo (ou o ícone de ondas, se não houver dado). */
export function setMarkerValue(dot: HTMLElement, meters: number | null) {
  if (meters == null) {
    dot.classList.remove('has-value')
    dot.innerHTML = WAVES_ICON
    return
  }
  dot.classList.add('has-value')
  dot.textContent = formatNumber(meters)
}

export interface MarkerDirections {
  /** De onde vem a ondulação, em graus (0 = norte). */
  swellFromDeg: number | null
  /** De onde vem o vento, em graus. */
  windFromDeg: number | null
  windKmh: number | null
}

/**
 * Desenha em volta do marcador, como nos sites de previsão, com animação leve:
 * - swell: 3 cristas turquesa que vão andando do mar em direção ao pico (o sentido da ondulação);
 * - vento: 3 setas laranja deslizando para onde o vento sopra.
 *
 * Cada desenho é feito "apontando para cima" e girado com rotate(graus): no SVG, rotate gira no
 * sentido horário, igual à bússola, então rotate(170) põe o "de onde vem" no sul-sudeste.
 * O movimento é feito por CSS num <g> de dentro (o de fora guarda a rotação), ver index.css.
 * Só números entram no SVG (nada vindo de texto de usuário).
 */
export function setMarkerDirections(svg: SVGSVGElement, { swellFromDeg, windFromDeg, windKmh }: MarkerDirections) {
  const parts: string[] = []

  if (swellFromDeg != null) {
    // Local: "para cima" (y negativo) = de onde a ondulação vem; as cristas andam para baixo, até perto do anel.
    const crests = [0, 1, 2]
      .map((i) => `<g class="swell-crest" style="animation-delay:${(-i * 0.9).toFixed(1)}s">${line(-13, -34, 13, -34, '#67e8f9', 3, 1)}</g>`)
      .join('')
    parts.push(`<g transform="rotate(${swellFromDeg.toFixed(0)})">${crests}</g>`)
  }

  if (windFromDeg != null) {
    // Se o vento vem quase do mesmo lado do swell, as rajadas vão um pouco para o lado para não se sobrepor.
    const close = swellFromDeg != null && angleDiff(windFromDeg, swellFromDeg) < 50
    const place = windFromDeg + (close ? 62 : 0)
    const opacity = windKmh != null && windKmh < 5 ? 0.55 : 0.95
    // Rajadas: traços levemente curvos no sentido do vento (local +y = para onde ele sopra).
    // Os pedaços tracejados "correm" pelo traço (animação do stroke-dashoffset no CSS).
    const gusts = [
      { x: -9, delay: 0, len: 1 },
      { x: 0, delay: -0.45, len: 1.2 },
      { x: 9, delay: -0.9, len: 0.9 },
    ]
      .map(({ x, delay, len }) => {
        const h = 15 * len
        return `<path class="wind-gust" style="animation-delay:${delay}s" d="M${x} ${-h} C ${x + 5} ${-h / 3}, ${x - 5} ${h / 3}, ${x} ${h}" fill="none" stroke="#fdba74" stroke-width="2.6" stroke-linecap="round" opacity="${opacity.toFixed(2)}"/>`
      })
      .join('')
    // Leva o grupo até o lugar ("place", a 36 px do pico) e gira as rajadas para o sentido do vento.
    parts.push(`<g transform="rotate(${place.toFixed(0)}) translate(0 -36) rotate(${(windFromDeg - place).toFixed(0)})">${gusts}</g>`)
  }

  svg.innerHTML = parts.join('')
}

/** Apaga as direções (picos que não estão selecionados). */
export function clearMarkerDirections(svg: SVGSVGElement) {
  svg.innerHTML = ''
}

/**
 * O nome do pico fica à direita do marcador; se as linhas do swell ou as setas do vento caírem
 * desse lado (vindo do leste), o nome vai para a esquerda para não cobrir nada.
 */
export function labelGoesLeft({ swellFromDeg, windFromDeg }: MarkerDirections): boolean {
  const eastSide = (deg: number) => {
    const d = ((deg % 360) + 360) % 360
    return d > 25 && d < 155
  }
  const windPlace =
    windFromDeg == null ? null : windFromDeg + (swellFromDeg != null && angleDiff(windFromDeg, swellFromDeg) < 50 ? 62 : 0)
  return (swellFromDeg != null && eastSide(swellFromDeg)) || (windPlace != null && eastSide(windPlace))
}

function angleDiff(a: number, b: number) {
  const d = Math.abs((((a - b) % 360) + 360) % 360)
  return Math.min(d, 360 - d)
}

function line(x1: number, y1: number, x2: number, y2: number, color: string, width: number, opacity: number) {
  const f = (n: number) => n.toFixed(1)
  return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity.toFixed(2)}"/>`
}
