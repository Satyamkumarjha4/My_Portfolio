import { expect, test, type Locator, type Page } from '@playwright/test'

// Phones (under 768px): the filter chips, Highlights/Everything and Copy answer a tap anywhere in
// a 44x44 area around them (index.css, .tap), while they still look as small as before.

test.skip(({ isMobile }) => isMobile, 'sets its own viewports: runs in the desktop project')

// Where a tap at the edges of the 44x44 area around the control lands: the control, or not.
const tapArea = (el: Locator) =>
  el.evaluate((node) => {
    const r = node.getBoundingClientRect()
    // Only a control in full view: inside the window and inside the row it scrolls in, if any.
    let box = { left: 0, right: innerWidth }
    for (let a = node.parentElement; a; a = a.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(a).overflowX)) {
        const s = a.getBoundingClientRect()
        box = { left: Math.max(box.left, s.left), right: Math.min(box.right, s.right) }
      }
    }
    if (r.left < box.left || r.right > box.right) return null
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const half = { x: Math.max(r.width, 44) / 2 - 1, y: Math.max(r.height, 44) / 2 - 1 }
    const points: [string, number, number][] = [
      ['top', cx, cy - half.y],
      ['bottom', cx, cy + half.y],
      ['left', cx - half.x, cy],
      ['right', cx + half.x, cy],
    ]
    const missed = points.filter(([, x, y]) => !node.contains(document.elementFromPoint(x, y))).map(([where]) => where)
    return { missed, height: Math.round(r.height), name: node.textContent?.trim().slice(0, 20) }
  })

// Each control in full view (a row that scrolls sideways shows the first few); at least one.
const check = async (els: Locator, seen: string[]) => {
  const n = await els.count()
  let checked = 0
  for (let i = 0; i < n; i++) {
    const el = els.nth(i)
    if (!(await el.isVisible())) continue
    const r = await tapArea(el)
    if (!r) continue
    // Still drawn smaller than the tap area: nothing grew.
    expect(r.height, r.name).toBeLessThan(44)
    checked++
    if (r.missed.length) seen.push(`${r.name}: ${r.missed.join(', ')}`)
  }
  expect(checked).toBeGreaterThan(0)
}

const jumpTo = async (page: Page, id: string) => {
  await page.evaluate((id) => {
    const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))
    window.scrollTo({ top: document.getElementById(id)!.getBoundingClientRect().top + scrollY - hh, behavior: 'instant' })
  }, id)
  await page.waitForTimeout(400)
}

for (const [width, height] of [
  [390, 844],
  [375, 667],
]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' })

    test('the journey’s chips and Highlights/Everything take a tap 44px around them', async ({ page }) => {
      await page.goto('/')
      await jumpTo(page, 'journey')
      const missed: string[] = []
      await check(page.getByRole('group', { name: 'Filter my journey' }).getByRole('button'), missed)
      await check(page.locator('#journey').getByRole('group', { name: 'How much to show' }).getByRole('button'), missed)
      expect(missed).toEqual([])
    })

    test('the toolkit’s skill chips, its filter chips and Highlights/Everything do too', async ({ page }) => {
      await page.goto('/')
      await jumpTo(page, 'toolkit')
      await page.locator('[data-skill]').first().click()
      await page.waitForTimeout(400)
      const missed: string[] = []
      // The row of skills that sticks under the top bar.
      await check(page.locator('[data-skill-scroll] [data-skill]'), missed)
      const filters = page.getByRole('group', { name: 'Filter these stops' })
      // In the middle of the window, clear of the sticky rows at the top.
      await filters.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await page.waitForTimeout(200)
      await check(filters.getByRole('button'), missed)
      await check(page.locator('#toolkit').getByRole('group', { name: 'How much to show' }).getByRole('button'), missed)
      expect(missed).toEqual([])
    })

    test('the toolkit’s Close does too, and looks as before', async ({ page }) => {
      await page.goto('/')
      await jumpTo(page, 'toolkit')
      await page.locator('[data-skill]').first().click()
      await page.waitForTimeout(400)
      const close = page.locator('#toolkit').getByRole('button', { name: 'Close' })
      await expect(close).toBeVisible()
      const look = await close.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return { h: Math.round(r.height), after: getComputedStyle(el, '::after').content, bg: cs.backgroundColor, border: cs.borderTopWidth }
      })
      // 40px tall as before, with the invisible 44px area around it, which paints nothing.
      expect(look).toEqual({ h: 40, after: '""', bg: 'rgba(0, 0, 0, 0)', border: '1px' })
      const missed: string[] = []
      await check(close, missed)
      expect(missed).toEqual([])
      // A tap 2px above it, inside the area, closes the results.
      const r = (await close.boundingBox())!
      await page.mouse.click(r.x + r.width / 2, r.y - 1)
      await expect(close).toBeHidden()
    })

    test('Copy in the footer does too', async ({ page }) => {
      await page.goto('/')
      const copy = page.getByRole('button', { name: 'Copy email address' })
      await copy.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await page.waitForTimeout(400)
      const missed: string[] = []
      await check(copy, missed)
      expect(missed).toEqual([])
    })
  })
}
