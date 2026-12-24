import { formatNumber } from '../forecast/forecastFormat'

/** Espelha o AchievementDto da API. */
export interface Achievement {
  id: string
  group: 'sessoes' | 'horas' | 'picos' | 'ondas' | 'constancia'
  title: string
  description: string
  unlocked: boolean
  unlockedAtUtc: string | null
  sessionId: string | null
  progress: number
  target: number
}

export const GROUP_TITLE: Record<Achievement['group'], string> = {
  sessoes: 'Sessões',
  horas: 'Horas na água',
  picos: 'Picos',
  ondas: 'Ondas',
  constancia: 'Constância',
}

/** Grupo pelo id ("sessoes-10" → sessões, "pico-x" e "picos-3" → picos, "onda-1.0" → ondas). */
export function groupOf(id: string): Achievement['group'] {
  const prefix = id.split('-')[0]
  return prefix === 'pico' || prefix === 'picos' ? 'picos' : prefix === 'onda' ? 'ondas' : (prefix as Achievement['group'])
}

/** Iniciais de um pico para o selo ("São Pedro" → "SP", "Maresias" → "MA"). */
function initials(name: string) {
  const words = name.replace(/^1ª vez em /, '').split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w))
  return (words.length > 1 ? words.slice(0, 2).map((w) => w[0]) : [...(words[0] ?? '?').slice(0, 2)]).join('').toUpperCase()
}

/** O que vai escrito no selo: "1ª", "10", "30H", "SP", "1M", "1,5M", "4". */
export function badgeText(a: Pick<Achievement, 'id' | 'title'>): string {
  const [group, ...rest] = a.id.split('-')
  const value = rest.join('-')
  switch (group) {
    case 'sessoes':
      return value === '1' ? '1ª' : value
    case 'horas':
      return `${value}H`
    case 'pico':
      return initials(a.title)
    case 'onda':
      return `${value.replace('.0', '').replace('.', ',')}M`
    default:
      return value
  }
}

/** Sessões: número em cima da onda. As outras: onda dentro do círculo com o número embaixo. */
export const badgeStyle = (group: string): 'wave' | 'circle' => (group === 'sessoes' ? 'wave' : 'circle')

/** "18/12" quando conquistada; senão quanto falta ("7 de 10", "12 de 30 h", "maior: 0,8 m", "2 de 4 semanas"). */
export function progressLabel(a: Achievement): string {
  if (a.unlocked && a.unlockedAtUtc) return new Date(a.unlockedAtUtc).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  switch (a.group) {
    case 'horas':
      return `${formatNumber(a.progress, a.progress % 1 ? 1 : 0)} de ${a.target} h`
    case 'ondas':
      return a.progress > 0 ? `maior: ${formatNumber(a.progress)} m` : 'ainda não'
    case 'constancia':
      return `${a.progress} de ${a.target} semanas`
    default:
      return `${a.progress} de ${a.target}`
  }
}
