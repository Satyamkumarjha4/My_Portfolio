import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolveSiteUrl } from './scripts/site-url.mjs'
import { lineIndexPlugin } from './scripts/line-index.mjs'
import { photosPresentPlugin } from './scripts/photos-present.mjs'
import { adminPlugin } from './admin-server/plugin.ts'
import { ACTIVE_PALETTE, PALETTES, paletteCss } from './src/ui/theme/palettes.ts'

// Writes .build/chunk-modules.json: for every JavaScript file of the build, the source files that went
// into it. scripts/check-bundle-size.mjs uses it to tell a chunk that is only cached README data
// (one src/generated/readmes/*.json file) from a chunk that contains code. It is kept out of dist/ so
// it is never deployed.
const chunkModules = (): Plugin => {
  let root = process.cwd()
  return {
    name: 'chunk-modules',
    apply: 'build',
    configResolved: (config) => {
      root = config.root
    },
    generateBundle(_options, bundle) {
      const modules: Record<string, string[]> = {}
      for (const [file, item] of Object.entries(bundle)) {
        if (item.type !== 'chunk') continue
        modules[file] = Object.keys(item.modules)
          .map((id) => (id.startsWith('\0') ? id : path.relative(root, id.split('?')[0]).split(path.sep).join('/')))
          .sort()
      }
      const dir = path.join(root, '.build')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'chunk-modules.json'), `${JSON.stringify(modules, null, 2)}\n`)
    },
  }
}

// The dev server, when a content file changes (an admin publish writes one): the site's pages load
// again to show it, and the admin's page stays as it is (a reload would close its publish dialog and
// lose a form being filled in). Vite would otherwise reload every open page. src/main.tsx listens.
const contentDir = path.resolve(import.meta.dirname, 'src/content')
const contentReload = (): Plugin => ({
  name: 'content-reload',
  apply: 'serve',
  handleHotUpdate({ file, server }) {
    if (path.dirname(path.resolve(file)) !== contentDir || !file.endsWith('.json')) return
    server.ws.send({ type: 'custom', event: 'portfolio:content-changed' })
    return []
  },
})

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
      chunkModules(),
      // The home page's small copy of the content (src/content/lineIndex.ts).
      lineIndexPlugin(),
      // The files in public/photos/: the hero and the terminus show a photo of site.json only when its
      // file is there.
      photosPresentPlugin(),
      // After lineIndexPlugin, which rebuilds the journey's copy of the content when a file changes.
      contentReload(),
      {
        name: 'site-url-in-html',
        transformIndexHtml: (html: string) => html.replaceAll('__SITE_URL__', siteUrl),
      },
      {
        // The active palette's colours as CSS variables (src/ui/theme/palettes.ts), inline so they
        // are there for the first paint, and the browser UI colour of the light theme (the app
        // sets the dark one when it starts in dark).
        name: 'palette-in-html',
        transformIndexHtml: () => [
          { tag: 'meta', attrs: { name: 'theme-color', content: PALETTES[ACTIVE_PALETTE].light.bg }, injectTo: 'head' },
          { tag: 'style', attrs: { id: 'palette' }, children: paletteCss(), injectTo: 'head' },
        ],
      },
    ],
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
      // Shown in the footer as "Last updated".
      __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    },
    // The dev server serves files from the project folder too: not the original photos
    // (photos/src/, scripts/photos.mjs). The build copies only public/, so they are never deployed.
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/photos/src/**'] } },
  }
})
