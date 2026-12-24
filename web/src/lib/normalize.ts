/** Sem acento e minúsculo: "Itaúna" e "itauna" viram a mesma coisa na busca. */
export const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
