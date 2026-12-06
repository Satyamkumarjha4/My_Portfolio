import { expect, test, type Page } from '@playwright/test'

// Every enabled button and link shows the hand; a disabled one (or aria-disabled: the dashed chips
// with nothing to show) shows not-allowed (index.css, the base layer). On the home page, a case
// file and the 404 page, with the phone menu open too.

test.skip(({ isMobile }) => isMobile, 'sets its own viewports: runs in the desktop project')

const wrong = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = []
    let checked = 0
    for (const el of document.querySelectorAll<HTMLElement>('button, a[href], [role="button"], [role="tab"], summary, label[for], select, input[type="checkbox"], input[type="radio"]')) {
      const disabled = (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true'
      const cursor = getComputedStyle(el).cursor
      const want = disabled ? 'not-allowed' : 'pointer'
      checked++
      if (cursor !== want) bad.push(`${el.tagName.toLowerCase()} “${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}”: ${cursor}`)
    }
    return { bad, checked }
  })

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test(`every button and link shows the right cursor, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const path of ['/', '/work/astro/core', '/projects/socra', '/no-such-page']) {
      await page.goto(path)
      // The case files load on demand: wait for the page itself, not the loading line.
      await expect(page.locator('[data-topbar]')).toBeVisible()
      await expect(page.getByRole('heading').first()).toBeVisible()
      const r = await wrong(page)
      expect(r.checked, path).toBeGreaterThan(3)
      expect(r.bad, path).toEqual([])
    }
    // The home page with the menu open (phones), and with a skill open in the toolkit.
    await page.goto('/')
    const menu = page.locator('[data-topbar] button[aria-controls]')
    if (await menu.isVisible()) {
      await menu.click()
      expect((await wrong(page)).bad, 'menu open').toEqual([])
      await page.keyboard.press('Escape')
    }
    await page.locator('[data-skill]').first().evaluate((el) => (el as HTMLElement).click())
    await page.waitForTimeout(400)
    expect((await wrong(page)).bad, 'a skill open').toEqual([])
  })
}

test('a chip with nothing to show says it cannot be clicked', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  // One stop uses Langfuse: most of the journey's categories have nothing to show.
  await page.goto('/?skill=Langfuse')
  const off = page.locator('#journey [aria-disabled="true"]')
  await expect(off.first()).toBeAttached()
  const n = await off.count()
  for (let i = 0; i < n; i++) expect(await off.nth(i).evaluate((el) => getComputedStyle(el).cursor)).toBe('not-allowed')
  const on = page.locator('#journey [role="group"][aria-label="Filter my journey"] button:not([aria-disabled])').first()
  expect(await on.evaluate((el) => getComputedStyle(el).cursor)).toBe('pointer')
})
