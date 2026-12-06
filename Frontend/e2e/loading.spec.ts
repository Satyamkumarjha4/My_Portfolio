import { expect, test } from '@playwright/test'

// What the home page loads, and when, on a phone (the mobile project): the hero's photos on show
// (the top one and the two tilted behind it, which the browser takes as the largest image) are
// asked for by the HTML itself; the photos hidden under the stack wait for the load event; the
// footer's photo waits until the toolkit is near, and is there before the footer shows.

test.skip(({ isMobile }) => !isMobile, 'a phone: runs in the mobile project')

const photo = (name: string) => (url: string) => new URL(url).pathname.startsWith(`/photos/${name}`)

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shifted: number }
    w.shifted = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) w.shifted += e.value
    }).observe({ type: 'layout-shift', buffered: true })
  })
})

test('the photos on show are preloaded by the HTML, the same files the <img>s pick, and fetched once', async ({ page }) => {
  await page.goto('/')
  const preloads = page.locator('link[rel="preload"][as="image"]')
  await expect(preloads).toHaveCount(3)
  for (let n = 1; n <= 3; n++) {
    const preload = preloads.nth(n - 1)
    const img = page.locator(`[data-photo="${n}"] img`)
    await expect(img).toHaveAttribute('fetchpriority', 'high')
    await expect(img).toHaveAttribute('loading', 'eager')
    expect(await preload.getAttribute('imagesrcset')).toBe(await img.getAttribute('srcset'))
    expect(await preload.getAttribute('imagesizes')).toBe(await img.getAttribute('sizes'))
    expect(await preload.getAttribute('fetchpriority')).toBe('high')
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
    const fetched = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name))
    expect(fetched.filter(photo(`satyam-${n}`))).toHaveLength(1)
  }
})

test('the photos hidden under the stack load only after the load event', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-photo] img')).toHaveCount(6)
  const hidden = () => page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\/photos\/satyam-[456]/.test(e.name)).length)
  await expect.poll(hidden).toBe(3)
  const r = await page.evaluate(() => {
    const load = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventStart
    const starts = performance
      .getEntriesByType('resource')
      .filter((e) => /\/photos\/satyam-[456]/.test(e.name))
      .map((e) => e.startTime)
    return { load, starts }
  })
  expect(r.starts).toHaveLength(3)
  for (const start of r.starts) expect(start).toBeGreaterThanOrEqual(r.load)
})

test('the footer photo waits for the toolkit, and is there before the footer shows; nothing shifts', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (req) => {
    if (photo('terminus')(req.url())) asked.push(req.url())
  })
  await page.goto('/')
  await page.waitForTimeout(1500)
  expect(asked).toEqual([])
  await expect(page.locator('[data-terminus-card] img')).toHaveCount(0)

  // The toolkit's top within one screen of the window.
  await page.evaluate(() => {
    const top = document.getElementById('toolkit')!.getBoundingClientRect().top + scrollY
    window.scrollTo({ top: top - 2 * innerHeight + 40, behavior: 'instant' })
  })
  await expect.poll(() => asked.length).toBe(1)
  const img = page.locator('[data-terminus-card] img')
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => (window as unknown as { shifted: number }).shifted)).toBe(0)
})

test('a link straight to the footer shows its photo', async ({ page }) => {
  await page.goto('/#terminus')
  await expect.poll(() => page.locator('[data-terminus-card] img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
})
