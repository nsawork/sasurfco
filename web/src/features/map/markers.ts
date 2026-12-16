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
 * Desenha em volta do marcador, como nos sites de previsão:
 * - swell: 3 linhas turquesa (as cristas das ondas), do lado de onde a ondulação chega;
 * - vento: 3 setas laranja apontando para onde o vento sopra.
 * Só números entram no SVG (nada vindo de texto de usuário).
 */
export function setMarkerDirections(svg: SVGSVGElement, { swellFromDeg, windFromDeg, windKmh }: MarkerDirections) {
  const parts: string[] = []

  if (swellFromDeg != null) {
    const from = unit(swellFromDeg) // vetor apontando para de onde a onda vem
    const along: [number, number] = [-from[1], from[0]] // perpendicular: direção da crista
    ;[32, 43, 54].forEach((dist, i) => {
      const half = 15 - i * 2
      const cx = from[0] * dist
      const cy = from[1] * dist
      parts.push(
        line(cx - along[0] * half, cy - along[1] * half, cx + along[0] * half, cy + along[1] * half, '#67e8f9', 3.2, 0.95 - i * 0.18),
      )
    })
  }

  if (windFromDeg != null) {
    // Se o vento vem quase do mesmo lado do swell, as setas vão um pouco para o lado para não se sobrepor.
    const close = swellFromDeg != null && angleDiff(windFromDeg, swellFromDeg) < 50
    const place = unit(windFromDeg + (close ? 62 : 0))
    const to = unit(windFromDeg + 180) // para onde o vento sopra
    const side: [number, number] = [-to[1], to[0]]
    const center: [number, number] = [place[0] * 46, place[1] * 46]
    const opacity = windKmh != null && windKmh < 5 ? 0.6 : 1
    ;[-8, 0, 8].forEach((offset) => {
      const bx = center[0] + side[0] * offset
      const by = center[1] + side[1] * offset
      const tail: [number, number] = [bx - to[0] * 11, by - to[1] * 11]
      const head: [number, number] = [bx + to[0] * 11, by + to[1] * 11]
      parts.push(line(tail[0], tail[1], head[0], head[1], '#fb923c', 2.4, opacity))
      // Ponta da seta: dois traços curtos voltando a ±35°.
      for (const turn of [35, -35]) {
        const back = rotate([-to[0], -to[1]], turn)
        parts.push(line(head[0], head[1], head[0] + back[0] * 6, head[1] + back[1] * 6, '#fb923c', 2.4, opacity))
      }
    })
  }

  svg.innerHTML = parts.join('')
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

/** Vetor unitário na tela para um ângulo de bússola (0 = cima/norte, sentido horário). */
function unit(deg: number): [number, number] {
  const r = (deg * Math.PI) / 180
  return [Math.sin(r), -Math.cos(r)]
}

function rotate([x, y]: [number, number], deg: number): [number, number] {
  const r = (deg * Math.PI) / 180
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]
}

function angleDiff(a: number, b: number) {
  const d = Math.abs((((a - b) % 360) + 360) % 360)
  return Math.min(d, 360 - d)
}

function line(x1: number, y1: number, x2: number, y2: number, color: string, width: number, opacity: number) {
  const f = (n: number) => n.toFixed(1)
  return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity.toFixed(2)}"/>`
}
