import { expect, test, type Page } from '@playwright/test'

// The snaps on a touch screen (the mobile project: a phone with touch). A swipe is real touch
// events sent through Chromium's input pipeline (CDP), so the page also scrolls natively while the
// finger moves, as it does on a phone.

test.skip(({ isMobile }) => !isMobile, 'touch: runs in the mobile project')

const GLIDE = 1000
// The finger's fling after it lifts cannot be cancelled (only a swipe's first move can be), so it
// may nudge the page a pixel or two past the place the glide ended on.
const FLING = 3

interface Geo {
  y: number
  J: number
  T: number
  E: number
}
const geo = (page: Page): Promise<Geo> =>
  page.evaluate(() => {
    const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))
    const top = (id: string) => Math.round(document.getElementById(id)!.getBoundingClientRect().top + scrollY - hh)
    const T = top('toolkit')
    return { y: Math.round(scrollY), J: top('journey'), T, E: Math.round(T - (innerHeight - hh)) }
  })
const jump = async (page: Page, y: number) => {
  await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y)
  await page.waitForTimeout(300)
}
// A finger from (x, y) moving dy up the screen (negative: down) in 12 steps, then lifted.
const swipe = async (page: Page, dy: number, y = 500) => {
  const cdp = await page.context().newCDPSession(page)
  const x = 150
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - (dy * i) / 12 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  await page.waitForTimeout(GLIDE)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('a swipe up from the hero glides to the journey; inside the journey the page scrolls', async ({ page }) => {
  await swipe(page, 200)
  let g = await geo(page)
  expect(Math.abs(g.y - g.J)).toBeLessThanOrEqual(FLING)
  await swipe(page, 300)
  g = await geo(page)
  expect(g.y).toBeGreaterThan(g.J + 100)
})

test('at the journey’s end a swipe up glides to the toolkit; a swipe down there goes back to the journey’s end', async ({ page }) => {
  let g = await geo(page)
  await jump(page, g.E)
  await swipe(page, 200)
  g = await geo(page)
  expect(Math.abs(g.y - g.T)).toBeLessThanOrEqual(FLING)
  // The page has moved with the finger before the swipe is long enough to decide: the decision
  // is still made from where the swipe began (at the toolkit).
  await swipe(page, -200, 300)
  g = await geo(page)
  expect(Math.abs(g.y - g.E)).toBeLessThanOrEqual(FLING)
})

test('a swipe down across the journey’s top stops there; another goes to the hero', async ({ page }) => {
  let g = await geo(page)
  await jump(page, g.J + 30)
  await swipe(page, -200, 300)
  g = await geo(page)
  expect(Math.abs(g.y - g.J)).toBeLessThanOrEqual(FLING)
  await swipe(page, -200, 300)
  expect((await geo(page)).y).toBe(0)
})
