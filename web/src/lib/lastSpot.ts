/**
 * Último pico escolhido, compartilhado entre o Mapa e Ondas: o que foi escolhido em um já abre escolhido no outro.
 * Guardado no navegador (sobrevive a recarregar a página); se o navegador bloquear, vale só enquanto o app está aberto.
 */
const KEY = 'sasurf.lastSpot'
let inMemory: string | null = null

export function getLastSpot(): string | null {
  try {
    return localStorage.getItem(KEY) ?? inMemory
  } catch {
    return inMemory
  }
}

export function rememberSpot(slug: string) {
  inMemory = slug
  try {
    localStorage.setItem(KEY, slug)
  } catch {
    // Navegador sem armazenamento (janela anônima, por exemplo): fica só na memória.
  }
}
