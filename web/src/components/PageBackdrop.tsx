import photo from '../assets/login-barrel.jpg'

/**
 * Fundo das páginas internas (Picos, Feed, Ondas): a mesma foto do login, levemente borrada
 * e escurecida para o conteúdo ficar legível. Fica fixo enquanto a página rola.
 * A página que usa precisa ser "relative isolate" para o fundo ficar atrás do conteúdo.
 */
export function PageBackdrop() {
  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden bg-abyss">
      <img src={photo} alt="" className="size-full scale-105 object-cover object-[60%_center] blur-[5px]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.45)_0%,rgb(4_18_31/0.62)_45%,rgb(4_18_31/0.85)_100%)]" />
    </div>
  )
}
