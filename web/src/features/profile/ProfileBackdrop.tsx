/** Classes do vidro usado nos cartões das telas de perfil. */
export const glass = 'border border-white/15 bg-white/[0.07] backdrop-blur-md'

/**
 * Vidro sem desfoque, para cartões que ficam DENTRO de outro cartão de vidro.
 * Desfoque dentro de desfoque (backdrop-filter aninhado) faz o navegador desenhar sombras
 * erradas quando outra parte da tela é redesenhada (ex.: ao passar o mouse no menu).
 */
export const glassFlat = 'border border-white/15 bg-white/[0.07]'

/**
 * Espaço da "capa" no topo do perfil (celular): a foto nítida aparece aqui por trás, vinda do AppBackdrop,
 * e o cartão do perfil sobe por cima dela.
 */
export function ProfileBackdrop() {
  return <div aria-hidden="true" className="h-48 sm:h-56 lg:h-[max(13rem,30vh)]" />
}

/**
 * Grade das telas de perfil. Celular: uma coluna. Computador: cartão à esquerda e conteúdo à direita,
 * as duas colunas subindo juntas sobre a capa.
 */
export const profileGrid =
  'mx-auto max-w-2xl px-5 pb-32 lg:grid lg:max-w-6xl lg:grid-cols-[320px_1fr] lg:items-stretch lg:gap-8 lg:px-10'

/** Quanto as colunas sobem sobre a capa no computador (mesmo valor nas duas, para ficarem alinhadas). */
const overlapCoverDesktop = 'lg:-mt-32'

/** Primeira coluna: sobe sobre a capa no celular e no computador. */
export const overlapCover = `relative z-10 -mt-20 ${overlapCoverDesktop}`

/** Segunda coluna: no celular vem logo abaixo da primeira; no computador sobe junto com ela. */
export const overlapCoverSecond = `relative z-10 ${overlapCoverDesktop}`
