// Foto: Jeremy Bishop no Unsplash (Unsplash License: uso livre, inclusive comercial, crédito opcional).
// https://unsplash.com/photos/barrel-wave-in-newport-beach-iftBhUFfecE
import photo from '../assets/login-barrel.jpg'

export type BackdropMode = 'blur' | 'photo'

/**
 * Fundo único do app inteiro: montado UMA vez (fora das rotas), então trocar de página nunca recarrega
 * a imagem nem pisca preto. Só muda o estilo, com transição suave:
 * - "blur": foto borrada e escurecida (Ondas, Picos, Feed...);
 * - "photo": foto nítida (login, perfil, editar perfil). A camada borrada some devagar: a foto "desembaça".
 */
export function AppBackdrop({ mode }: { mode: BackdropMode }) {
  const blur = mode === 'blur'
  const fade = 'transition-opacity duration-500 ease-out'

  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden bg-abyss">
      {/* Foto nítida, sempre por baixo */}
      <img src={photo} alt="" className="absolute inset-0 size-full object-cover object-[60%_center]" />
      {/* Mesma foto borrada por cima: aparece nas páginas "blur" e some no perfil */}
      <img
        src={photo}
        alt=""
        className={`absolute inset-0 size-full scale-105 object-cover object-[60%_center] blur-[5px] ${fade} ${blur ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Escurecimento das páginas "blur" (conteúdo legível em cima) */}
      <div
        className={`absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.45)_0%,rgb(4_18_31/0.62)_45%,rgb(4_18_31/0.85)_100%)] ${fade} ${blur ? 'opacity-100' : 'opacity-0'}`}
      />
      {/* Escurecimento das telas "photo". Celular: a foto desce até sumir no fundo. Computador: escurece em direção ao painel. */}
      <div className={`${fade} ${blur ? 'opacity-0' : 'opacity-100'}`}>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_18_31/0.15)_0%,rgb(4_18_31/0.55)_40%,rgb(4_18_31/0.8)_70%,rgb(4_18_31)_100%)] lg:hidden" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,transparent_0%,transparent_30%,rgb(4_18_31/0.45)_55%,rgb(4_18_31/0.78)_75%,rgb(4_18_31/0.88)_100%)] lg:block" />
      </div>
    </div>
  )
}
