import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/** While developing, everything under /api goes on to the backend. */
const backend = {
  target: 'http://localhost:3000',
  configure: (proxy) => {
    proxy.on('error', (_error, _request, response) => {
      if (!('writeHead' in response)) return
      const message = 'The API is not running. The frontend expects it on http://localhost:3000.'
      response.writeHead(503, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ code: 'OFFLINE', message }))
    })
  },
}

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/api': backend } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    coverage: {
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/test/**', 'src/main.jsx', 'src/**/*.test.*'],
    },
  },
})
