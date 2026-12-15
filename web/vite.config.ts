import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // O front chama sempre "/api/..." no mesmo domínio. Em dev o Vite repassa para a API .NET;
    // em produção a Vercel fará o mesmo (rewrite), o que mantém os cookies de login no mesmo site.
    proxy: {
      '/api': 'http://localhost:5220',
      '/health': 'http://localhost:5220',
    },
  },
})
