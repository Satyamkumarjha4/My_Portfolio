/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Always defined at build time (vite.config.ts falls back to the default URL).
  readonly VITE_SITE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// The day the site was built (YYYY-MM-DD), injected by vite.config.ts.
declare const __BUILD_DATE__: string
