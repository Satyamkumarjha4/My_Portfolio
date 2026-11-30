import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolveSiteUrl } from './scripts/site-url.mjs'
import { adminPlugin } from './admin-server/plugin.ts'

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
