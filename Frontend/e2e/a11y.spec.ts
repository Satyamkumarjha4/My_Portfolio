import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Zero serious or critical axe violations (WCAG 2.2 AA and best practices) on every kind of page,
// in both themes, at desktop and phone sizes (the two projects in playwright.config.ts). The
// motion is turned off, so every row is in its final state when it is checked.
const PAGES = [
  { name: 'home, Highlights', path: '/', ready: 'My journey' },
  { name: 'home, Everything', path: '/?view=all', ready: 'My journey' },
  { name: 'home, the toolkit split view (Highlights)', path: '/?tk=Python#toolkit', ready: /stops where I used Python/ },
  { name: 'home, the toolkit split view (Everything)', path: '/?tk=Python&tkview=all#toolkit', ready: /stops where I used Python/ },
  { name: 'home, at the terminus', path: '/#terminus', ready: 'Next stop: your team?' },
  { name: 'a Major project', path: '/projects/socra', ready: /P-\d+ · Socra/i },
  { name: 'a Learning project', path: '/projects/car', ready: /P-\d+ · /i },
  { name: 'a work case file', path: '/work/astro/gateway', ready: /W-\d+/i },
  { name: 'a /file page', path: '/file/cbs8', ready: /H-\d+/i },
  { name: 'the 404 page', path: '/no-such-page', ready: 'Off the line.' },
]

const serious = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  for (const v of violations) console.log(`[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length})\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`)
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce' })

    for (const p of PAGES) {
      test(`${p.name} has no serious or critical violations`, async ({ page }) => {
        await page.goto(p.path)
        await expect(page.getByRole('heading', { name: p.ready }).first()).toBeVisible()
        await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /dark/ : /^(?!.*dark)/)
        expect(await serious(page)).toEqual([])
      })
    }
  })
}

test('an unknown address answers 404, an unknown case file too', async ({ request }) => {
  for (const path of ['/no-such-page', '/projects/no-such-project', '/file/no-such-file']) {
    expect((await request.get(path)).status(), path).toBe(404)
  }
  expect((await request.get('/projects/socra')).status()).toBe(200)
})

test('the toolkit split view opened by a tap, and the terminus after "Copy email"', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.locator('#toolkit').getByRole('button', { name: /^LangGraph \d+ stops?$/ }).click()
  await expect(page).toHaveURL(/tk=LangGraph/)
  await expect(page.locator('#toolkit').getByRole('button', { name: /^LangGraph \d+ stops?$/ })).toHaveAttribute('aria-pressed', 'true')
  expect(await serious(page)).toEqual([])
  await page.getByRole('button', { name: 'Copy email' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await serious(page)).toEqual([])
})
