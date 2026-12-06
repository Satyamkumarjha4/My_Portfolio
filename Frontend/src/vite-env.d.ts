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

// The files in public/photos/ (scripts/photos-present.mjs). A photo of site.json whose file is
// missing is shown as an empty frame, not a broken image.
declare module "virtual:photos-present" {
  const present: readonly string[]
  export default present
}

// The home page's small copy of the content, made at build time (scripts/line-index.mjs).
declare module "virtual:line-index" {
  const index: import("./content/lineIndex").LineIndex
  export default index
}
