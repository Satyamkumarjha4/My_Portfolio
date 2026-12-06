import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { resolveSiteUrl } from './scripts/site-url.mjs'
import { lineIndexPlugin } from './scripts/line-index.mjs'
import { photosPresentPlugin } from './scripts/photos-present.mjs'

export default defineConfig({
  // Tests pass the photos that exist explicitly; by default none do.
  plugins: [react(), lineIndexPlugin(), photosPresentPlugin(undefined, { fixed: [] })],
  define: {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(resolveSiteUrl(loadEnv('test', '.', 'VITE_').VITE_SITE_URL)),
    __BUILD_DATE__: JSON.stringify('2026-01-02'),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs', 'admin-server/**/*.test.ts'],
  },
})
