import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Testes do site: usam a mesma configuração do Vite e um navegador simulado (jsdom).
// TZ fixo em Brasília: horários e "hoje/amanhã" dão o mesmo resultado em qualquer computador (inclusive no CI).
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
      env: { TZ: 'America/Sao_Paulo' },
      restoreMocks: true,
    },
  }),
)
