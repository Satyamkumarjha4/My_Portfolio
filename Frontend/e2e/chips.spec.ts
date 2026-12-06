import { expect, test, type Locator, type Page } from '@playwright/test'

// The rows of chips on a phone (the journey's filters, the toolkit's skills and its filters): a
// finger swipes them sideways, a vertical swipe that starts on one still scrolls the page, and a
// soft fade shows the side that has more. Real touch events through Chromium's input pipeline
// (CDP), in the mobile project.

const toJourney = async (page: Page) => {
  await page.evaluate(() => {
    const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))
    window.scrollTo({ top: document.getElementById('journey')!.getBoundingClientRect().top + scrollY - hh, behavior: 'instant' })
  })
  await page.waitForTimeout(400)
}
// A finger from (x, y) moving by (dx, dy) in 12 steps, then lifted, then time for its momentum.
const swipe = async (page: Page, x: number, y: number, dx: number, dy: number) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  await page.waitForTimeout(900)
}
const left = (row: Locator) => row.evaluate((el) => el.scrollLeft)
const y = (page: Page) => page.evaluate(() => scrollY)

test.describe('touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch: runs in the mobile project')

  test('the journey’s filter row swipes sideways, straight or with a little drift either way, and the page stays', async ({ page }) => {
    await page.goto('/')
    const row = page.getByRole('group', { name: 'Filter my journey' })
    for (const drift of [0, 35, -35]) {
      await toJourney(page)
      await row.evaluate((el) => el.scrollTo({ left: 0, behavior: 'instant' }))
      const before = await y(page)
      const r = (await row.boundingBox())!
      await swipe(page, r.x + r.width - 40, r.y + r.height / 2, -220, drift)
      expect(await left(row), `drift ${drift}`).toBeGreaterThan(100)
      // No glide to the hero (the bug: a downward drift at the journey's top took the page there).
      expect(Math.abs((await y(page)) - before), `drift ${drift}`).toBeLessThanOrEqual(40)
    }
  })

  test('a vertical swipe that starts on the row scrolls the page, not the row', async ({ page }) => {
    await page.goto('/')
    await toJourney(page)
    const row = page.getByRole('group', { name: 'Filter my journey' })
    const before = await y(page)
    const r = (await row.boundingBox())!
    await swipe(page, r.x + r.width / 2, r.y + r.height / 2, 0, -250)
    expect(await y(page)).toBeGreaterThan(before + 150)
    expect(await left(row)).toBe(0)
  })

  test('the row fades at the side that has more, and shows no scrollbar', async ({ page }) => {
    await page.goto('/')
    await toJourney(page)
    const row = page.getByRole('group', { name: 'Filter my journey' })
    await expect(row).toHaveAttribute('data-more', 'end')
    const look = await row.evaluate((el) => ({ bar: getComputedStyle(el).scrollbarWidth, mask: getComputedStyle(el).maskImage, gap: (el as HTMLElement).offsetHeight - el.clientHeight }))
    expect(look.bar).toBe('none')
    expect(look.gap).toBe(0)
    expect(look.mask).toContain('linear-gradient')
    const r = (await row.boundingBox())!
    await swipe(page, r.x + r.width - 40, r.y + r.height / 2, -120, 0)
    await expect(row).toHaveAttribute('data-more', /both|start/)
    await row.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }))
    await expect(row).toHaveAttribute('data-more', 'start')
  })

  test('the toolkit’s skill row and its filter row swipe the same way', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => document.getElementById('toolkit')!.scrollIntoView({ behavior: 'instant' }))
    await page.waitForTimeout(300)
    await page.locator('[data-skill]').first().evaluate((el) => (el as HTMLElement).click())
    await page.waitForTimeout(600)
    for (const row of [page.locator('[data-skill-scroll]'), page.getByRole('group', { name: 'Filter these stops' })]) {
      await row.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await page.waitForTimeout(300)
      const fits = await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 2)
      if (fits) continue // nothing to swipe at this width
      await row.evaluate((el) => el.scrollTo({ left: 0, behavior: 'instant' }))
      const before = await y(page)
      const r = (await row.boundingBox())!
      await swipe(page, r.x + r.width - 40, r.y + r.height / 2, -200, 30)
      expect(await left(row)).toBeGreaterThan(80)
      expect(Math.abs((await y(page)) - before)).toBeLessThanOrEqual(40)
    }
  })
})

test('the keyboard reaches every chip in the row with Tab, and the row follows focus', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard: runs in the desktop project')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await toJourney(page)
  const row = page.getByRole('group', { name: 'Filter my journey' })
  const chips = row.getByRole('button')
  const n = await chips.count()
  await chips.first().focus()
  for (let i = 1; i < n; i++) {
    await page.keyboard.press('Tab')
    await expect(chips.nth(i)).toBeFocused()
    // The focused chip is brought fully into the row's view, clear of its faded edges.
    await expect
      .poll(
        () =>
          chips.nth(i).evaluate((el) => {
            const a = el.getBoundingClientRect()
            const b = el.parentElement!.getBoundingClientRect()
            return a.left >= b.left - 1 && a.right <= b.right + 1
          }),
        { message: `chip ${i}` },
      )
      .toBe(true)
  }
})
