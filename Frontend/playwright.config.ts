import { defineConfig, devices } from '@playwright/test'

// Accessibility checks in a real browser (e2e/): the built site, served the way Vercel serves it
// (scripts/preview-prod.mjs: redirects, rewrites, real 404s, the CSP). Run `npm run build` first.
// Locally, PW_CHANNEL=chrome uses the installed Chrome instead of Playwright's own Chromium.
const PORT = 4317
// The admin's end-to-end test (e2e/admin.spec.ts) runs against the dev server on a throwaway copy of
// the repository (scripts/admin-e2e-server.mjs): a fresh copy for every run.
const ADMIN_PORT = 4318
const channel = process.env.PW_CHANNEL || undefined

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, channel },
  projects: [
    { name: 'desktop', testIgnore: 'admin.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, channel } },
    { name: 'mobile', testIgnore: 'admin.spec.ts', use: { ...devices['Pixel 7'], channel } },
    { name: 'admin', testMatch: 'admin.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, channel, baseURL: `http://localhost:${ADMIN_PORT}` } },
  ],
  webServer: [
    {
      command: `node scripts/preview-prod.mjs --skip-build --port ${PORT}`,
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `node scripts/admin-e2e-server.mjs --port ${ADMIN_PORT}`,
      url: `http://localhost:${ADMIN_PORT}/admin`,
      // Never reused: every run starts from a fresh copy.
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
