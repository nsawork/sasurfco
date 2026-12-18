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
 * - vento: fiapos de vento cinza correndo para onde o vento sopra (mais rápidos quanto mais forte o vento).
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
    // Se o vento vem quase do mesmo lado do swell, o vento vai um pouco para o lado para não se sobrepor.
    const close = swellFromDeg != null && angleDiff(windFromDeg, swellFromDeg) < 50
    const place = windFromDeg + (close ? 62 : 0)
    const opacity = windKmh != null && windKmh < 5 ? 0.8 : 1
    // Velocidade da animação acompanha o vento de verdade: 3 km/h ≈ 2,3 s por passada; 30 km/h ≈ 0,9 s.
    const duration = Math.min(2.4, Math.max(0.9, 2.4 - (windKmh ?? 8) / 20))
    // Fiapos de vento (local +y = para onde ele sopra): finos, de tamanhos diferentes, levemente ondulados;
    // dois terminam num redemoinho, como o desenho clássico do vento. Um pedaço de cada fiapo corre ao longo
    // do caminho e some (pathLength=100 + stroke-dashoffset no CSS), cada um no seu tempo.
    const streaks = [
      { x: -16, y: -18, len: 34, phase: 0, curl: false, width: 2.8 },
      { x: -7, y: -26, len: 50, phase: 0.55, curl: true, width: 3.4 },
      { x: 2, y: -20, len: 38, phase: 0.25, curl: false, width: 2.9 },
      { x: 10, y: -27, len: 48, phase: 0.8, curl: true, width: 3.2 },
      { x: 18, y: -16, len: 30, phase: 0.4, curl: false, width: 2.6 },
    ]
      .map(({ x, y, len, phase, curl, width }) => {
        const wave = `M${x} ${y} C ${x + 5} ${y + len * 0.3}, ${x - 5} ${y + len * 0.65}, ${x} ${y + len}`
        const swirl = curl ? ' c 0 6 -7 9 -9 4 c -1.5 -4 3 -6 5 -3' : ''
        return `<path class="wind-streak" pathLength="100" style="animation-duration:${duration.toFixed(2)}s;animation-delay:${(-phase * duration).toFixed(2)}s" d="${wave}${swirl}" fill="none" stroke="#f1f5f9" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity.toFixed(2)}"/>`
      })
      .join('')
    // Leva o grupo até o lugar ("place", a 46 px do pico) e gira os fiapos para o sentido do vento.
    parts.push(`<g transform="rotate(${place.toFixed(0)}) translate(0 -46) rotate(${(windFromDeg - place).toFixed(0)})">${streaks}</g>`)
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
