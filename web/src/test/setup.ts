import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Desmonta a tela de cada teste ao terminar (sem isso, o próximo teste enxerga os botões do anterior).
afterEach(() => cleanup())
