import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'static-gallery-entry',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const home = bundle['index.html']
        if (!home || home.type !== 'asset') this.error('A página inicial não foi gerada.')
        this.emitFile({ type: 'asset', fileName: 'galeria/index.html', source: home.source })
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: {
      '/api/website-chat': 'http://127.0.0.1:3001',
    },
  },
  base: process.env.GITHUB_PAGES_BASE || '/',
})
