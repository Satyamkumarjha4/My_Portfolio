import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolveSiteUrl } from './scripts/site-url.mjs'
import { adminPlugin } from './admin-server/plugin.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // VITE_SITE_URL is the single source for the public URL (canonical, OG, sitemap).
  const siteUrl = resolveSiteUrl(loadEnv(mode, '.', 'VITE_').VITE_SITE_URL)

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Dev-only local admin API (apply: 'serve'); never part of `vite build`.
      adminPlugin(),
      {
        name: 'site-url-in-html',
        transformIndexHtml: (html: string) => html.replaceAll('__SITE_URL__', siteUrl),
      },
    ],
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
      // Shown in the footer as "Last updated".
      __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    },
  }
})
