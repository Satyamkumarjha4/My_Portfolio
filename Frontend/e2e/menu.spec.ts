import { expect, test, type Page } from '@playwright/test'

// The small-screen menu (components/shell/TopBar.tsx): it opens over the page, which is blurred,
// dimmed and held still behind it; focus stays in it; Escape, the button, a click on the page or a
// link close it. On the home page (under 768px) and on a case file (under 1024px).

test.skip(({ isMobile }) => isMobile, 'sets its own viewports: runs in the desktop project')

const toggle = (page: Page) => page.locator('[data-topbar] button[aria-controls]')
const panel = (page: Page) => page.locator('[data-topbar] nav[id]')
// A click where the pointer is, as a person makes it (locator.click would first scroll the sticky
// bar "into view", which moves the page).
const press = async (page: Page, where: { x: number; y: number; width: number; height: number } | null) => {
  await page.mouse.click(where!.x + where!.width / 2, where!.y + where!.height / 2)
}
const openMenu = async (page: Page) => {
  await press(page, await toggle(page).boundingBox())
  await expect(panel(page)).toBeVisible()
  await page.waitForTimeout(250)
}
const state = (page: Page) =>
  page.evaluate(() => ({
    y: scrollY,
    journey: Math.round(document.getElementById('journey')?.getBoundingClientRect().top ?? 0),
    bar: Math.round(document.querySelector('[data-topbar]')!.getBoundingClientRect().height),
    topbarH: getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'),
  }))
const toJourney = async (page: Page) => {
  await page.evaluate(() => {
    const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))
    window.scrollTo({ top: document.getElementById('journey')!.getBoundingClientRect().top + scrollY - hh, behavior: 'instant' })
  })
  await page.waitForTimeout(400)
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`home page, 390×844, ${colorScheme}`, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme })

    test.beforeEach(async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await toJourney(page)
    })

    test('opens over the page: nothing moves, the page is blurred and dimmed, the bar stays sharp', async ({ page }) => {
      const before = await state(page)
      await openMenu(page)
      expect(await state(page)).toEqual(before)
      const scrim = page.locator('[data-menu-scrim]')
      await expect(scrim).toBeVisible()
      const look = await scrim.evaluate((el) => {
        const cs = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        const bar = document.querySelector('[data-topbar]')!.getBoundingClientRect()
        // What is on top at the middle of the bar, and in the middle of the page below it.
        const atBar = document.elementFromPoint(40, bar.top + bar.height / 2)
        const atPage = document.elementFromPoint(innerWidth / 2, innerHeight - 40)
        return {
          filter: cs.backdropFilter || cs.getPropertyValue('-webkit-backdrop-filter'),
          tint: cs.backgroundColor,
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          barBottom: Math.round(bar.bottom),
          barOnTop: !!atBar?.closest('[data-topbar]') && !atBar.closest('[data-menu-scrim]'),
          scrimOnTop: atPage === el || !!atPage?.closest('[data-topbar] nav'),
        }
      })
      expect(look.filter).toBe('blur(10px)')
      expect(look.tint).not.toBe('rgba(0, 0, 0, 0)')
      expect(look.top).toBe(look.barBottom)
      expect(look.bottom).toBe(844)
      expect(look.barOnTop).toBe(true)
      expect(look.scrimOnTop).toBe(true)
      // Back to the top hides meanwhile.
      await expect(page.getByRole('button', { name: 'Back to the top' })).toBeHidden()
    })

    test('the page holds still behind it: the wheel and the keys do not scroll it', async ({ page }) => {
      await openMenu(page)
      const { y } = await state(page)
      await page.mouse.move(200, 700)
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(400)
      await page.keyboard.press('PageDown')
      await page.waitForTimeout(400)
      expect((await state(page)).y).toBe(y)
      expect(await page.evaluate(() => document.documentElement.hasAttribute('data-scroll-locked'))).toBe(true)
    })

    test('focus goes into it and stays there; Escape closes it and returns focus to the button', async ({ page }) => {
      await openMenu(page)
      const links = panel(page).getByRole('link')
      await expect(links.first()).toBeFocused()
      const n = await links.count()
      // Round the menu twice with Tab, and back with Shift+Tab: always the links or the button.
      for (let i = 0; i < 2 * (n + 1); i++) {
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => !!document.activeElement?.closest('[data-topbar] nav[id]') || document.activeElement?.hasAttribute('aria-controls'))).toBe(true)
      }
      await page.keyboard.press('Shift+Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('[data-topbar] nav[id]') || document.activeElement?.hasAttribute('aria-controls'))).toBe(true)
      await page.keyboard.press('Escape')
      await expect(panel(page)).toBeHidden()
      await expect(toggle(page)).toBeFocused()
      await expect(page.locator('[data-menu-scrim]')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.hasAttribute('data-scroll-locked'))).toBe(false)
    })

    test('a click on the blurred page closes it, and so does the button', async ({ page }) => {
      const before = await state(page)
      await openMenu(page)
      await page.mouse.click(200, 760)
      await expect(panel(page)).toBeHidden()
      await expect(toggle(page)).toBeFocused()
      expect(await state(page)).toEqual(before)
      await openMenu(page)
      await press(page, await toggle(page).boundingBox())
      await expect(panel(page)).toBeHidden()
      expect(await state(page)).toEqual(before)
    })

    test('a link closes it, then glides to its section, which lands under the bar', async ({ page }) => {
      await openMenu(page)
      await press(page, await panel(page).getByRole('link', { name: 'My toolkit' }).boundingBox())
      await expect(panel(page)).toBeHidden()
      await page.waitForTimeout(900)
      const r = await page.evaluate(() => ({
        y: scrollY,
        T: Math.round(document.getElementById('toolkit')!.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))),
      }))
      expect(Math.abs(r.y - r.T)).toBeLessThanOrEqual(1)
      await expect(page.getByRole('heading', { level: 2, name: 'My toolkit' })).toBeFocused()
    })
  })
}

test('on a case file at 1000 wide (its links fold below 1024), the same: over the page, blurred, nothing moves', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 768 })
  await page.goto('/work/astro/core')
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
  const before = await page.evaluate(() => Math.round(document.querySelector('[data-paper]')!.getBoundingClientRect().top))
  await openMenu(page)
  expect(await page.evaluate(() => Math.round(document.querySelector('[data-paper]')!.getBoundingClientRect().top))).toBe(before)
  await expect(page.locator('[data-menu-scrim]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
})

test('with less motion it fades in without sliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await openMenu(page)
  const t = await panel(page).evaluate((el) => ({ property: getComputedStyle(el).transitionProperty, duration: getComputedStyle(el).transitionDuration, translate: getComputedStyle(el).translate }))
  expect(t.property).toBe('opacity')
  expect(t.duration).toBe('0.2s')
  expect(t.translate).toBe('none')
})
