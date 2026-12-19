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

/** Raio do anel-bússola em volta da altura (a bolinha do meio tem 21). */
const RING_R = 34

/**
 * Anel-bússola em volta do pico escolhido:
 * - um anel fino com 12 marquinhas (como uma bússola);
 * - um arco azul NO anel, do lado de onde vem a ondulação, piscando devagar;
 * - dois chevrons cinza (») do lado de onde vem o vento, apontando para o centro.
 *
 * Cada desenho é feito "em cima" (norte) e girado com rotate(graus): no SVG, rotate gira no sentido
 * horário, igual à bússola, então rotate(170) põe o "de onde vem" no sul-sudeste.
 * Só números entram no SVG (nada vindo de texto de usuário).
 */
export function setMarkerDirections(svg: SVGSVGElement, { swellFromDeg, windFromDeg, windKmh }: MarkerDirections) {
  const ticks = Array.from({ length: 12 }, (_, i) => `<line transform="rotate(${i * 30})" x1="0" y1="${-RING_R + 4}" x2="0" y2="${-RING_R}" stroke="rgb(255 255 255 / 0.4)" stroke-width="1"/>`).join('')
  const parts = [`<circle r="${RING_R}" fill="rgb(4 18 31 / 0.55)" stroke="rgb(255 255 255 / 0.35)" stroke-width="1.5"/>`, ticks]

  if (swellFromDeg != null) {
    // Arco de 44° centrado no norte (antes de girar): de -22° a +22° no anel.
    const [x, y] = [Math.sin((22 * Math.PI) / 180) * RING_R, -Math.cos((22 * Math.PI) / 180) * RING_R]
    parts.push(
      `<path class="swell-arc" transform="rotate(${swellFromDeg.toFixed(0)})" d="M${(-x).toFixed(1)} ${y.toFixed(1)} A${RING_R} ${RING_R} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="#38bdf8" stroke-width="6" stroke-linecap="round"/>`,
    )
  }

  if (windFromDeg != null) {
    // Vento fraco (menos de 5 km/h) aparece mais apagado.
    const opacity = windKmh != null && windKmh < 5 ? 0.6 : 1
    parts.push(
      `<path transform="rotate(${windFromDeg.toFixed(0)}) translate(0 ${-RING_R - 9})" d="M-5 -6 L0 -1 L5 -6 M-5 1 L0 6 L5 1" fill="none" stroke="#e2e8f0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`,
    )
  }

  svg.innerHTML = parts.join('')
}

/** Apaga o anel (picos que não estão selecionados). */
export function clearMarkerDirections(svg: SVGSVGElement) {
  svg.innerHTML = ''
}
