import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { site } from '../src/config/site'

// Zero serious or critical axe violations (WCAG 2.2 AA and best practices) on every kind of page,
// in both themes, at desktop and phone sizes (the two projects in playwright.config.ts). The
// motion is turned off, so every row is in its final state when it is checked.
const PAGES = [
  { name: 'home, Highlights', path: '/', ready: 'My journey' },
  { name: 'home, Everything', path: '/?view=all', ready: 'My journey' },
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

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme, stage 4b`, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce' })

    test('the toolkit split view, a filter on', async ({ page }) => {
      await page.goto('/')
      const toolkit = page.locator('#toolkit')
      await toolkit.getByRole('button', { name: /^Python\s*\d+\s*stops?$/ }).click()
      await expect(page.getByRole('heading', { level: 3, name: /stops where I used Python$/ })).toBeFocused()
      await page.getByRole('group', { name: 'Filter these stops' }).getByRole('button', { name: /^Projects/ }).click()
      await toolkit.getByRole('button', { name: 'Everything' }).click()
      expect(await serious(page)).toEqual([])
    })

    test('the terminus, all the way down', async ({ page }) => {
      await page.goto('/#terminus')
      await expect(page.getByRole('heading', { name: site.terminus.headline })).toBeInViewport()
      expect(await serious(page)).toEqual([])
    })
  })
}

// The small-screen menu, open and closed, on the home page and a case file: in both themes. The
// desktop project sets a phone-sized window (and one where a case file folds its links); the
// mobile project is a phone already.
for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme, the menu`, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce' })

    for (const [path, width] of [['/', 390], ['/work/astro/core', 1000]] as const) {
      test(`${path}: closed, then open`, async ({ page, isMobile }) => {
        if (!isMobile) await page.setViewportSize({ width, height: 800 })
        await page.goto(path)
        const button = page.getByRole('button', { name: 'Open menu' })
        await expect(button).toBeVisible()
        expect(await serious(page), 'closed').toEqual([])
        const box = (await button.boundingBox())!
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')
        await page.waitForTimeout(300)
        expect(await serious(page), 'open').toEqual([])
      })
    }
  })
}
