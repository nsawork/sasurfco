import coverPhoto from '../../assets/login-barrel.jpg'

/** Classes do vidro usado nos cartões das telas de perfil. */
export const glass = 'border border-white/15 bg-white/[0.07] backdrop-blur-md'

/**
 * Vidro sem desfoque, para cartões que ficam DENTRO de outro cartão de vidro.
 * Desfoque dentro de desfoque (backdrop-filter aninhado) faz o navegador desenhar sombras
 * erradas quando outra parte da tela é redesenhada (ex.: ao passar o mouse no menu).
 */
export const glassFlat = 'border border-white/15 bg-white/[0.07]'

/**
 * Fundo das telas de perfil: a foto da onda borrada cobrindo a tela e, no topo, a mesma foto nítida
 * (capa de ponta a ponta) que se dissolve no fundo graças a uma máscara de transparência.
 * A altura da capa acompanha a altura da tela, para o conteúdo caber sem rolar.
 */
export function ProfileBackdrop() {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden">
        <img src={coverPhoto} alt="" className="size-full scale-125 object-cover blur-2xl saturate-125" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.35)_0%,rgb(4_18_31/0.7)_45%,rgb(4_18_31/0.9)_100%)]" />
      </div>
      <div
        aria-hidden="true"
        className="relative h-48 overflow-hidden [mask-image:linear-gradient(180deg,#000_40%,transparent_100%)] sm:h-56 lg:h-[max(13rem,30vh)]"
      >
        <img src={coverPhoto} alt="" className="size-full object-cover object-[60%_40%]" />
      </div>
    </>
  )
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
