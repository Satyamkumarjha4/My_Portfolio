import { expect, test, type Page } from '@playwright/test'

// The home page's interactions in a real browser, at desktop and phone sizes (playwright.config.ts):
// the main line drawn to the end, the hero's cue and its snap to "My journey", the lanes, the
// toolkit's split view, the footer reveal and "Copy email". Motion is on unless a test turns it off.
test.use({ reducedMotion: 'no-preference' })

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
const journeyTop = (page: Page) => page.evaluate(() => Math.round(document.getElementById('journey')!.getBoundingClientRect().top + window.scrollY))
// Where the hero's snap sits: the hero's top, or for a hero taller than the window, where its bottom meets the window's.
const heroSnapTop = (page: Page) =>
  page.evaluate(() => {
    const top = Math.max(0, document.getElementById('journey')!.getBoundingClientRect().top + window.scrollY - window.innerHeight)
    return top <= 80 ? 0 : Math.round(top)
  })
const settled = async (page: Page, ms = 900) => page.waitForTimeout(ms)

// A scroll gesture the way the visitor makes it: the wheel on a desktop, a swipe on a phone.
const gesture = async (page: Page, direction: 'down' | 'up') => {
  if (!isPhone(page)) {
    await page.mouse.move(700, 450)
    await page.mouse.wheel(0, direction === 'down' ? 60 : -60)
    return
  }
  const cdp = await page.context().newCDPSession(page)
  const [from, to] = direction === 'down' ? [600, 440] : [300, 460]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: from }] })
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: from + ((to - from) * i) / 8 }] })
    await page.waitForTimeout(15)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

const openHome = async (page: Page, path = '/') => {
  await page.goto(path)
  await expect(page.getByRole('heading', { name: 'My journey' })).toBeVisible()
  // The fonts and the first paint settle.
  await page.waitForTimeout(300)
}

test.describe('the main line', () => {
  for (const [name, path] of [
    ['Highlights', '/'],
    ['Everything', '/?view=all'],
    ['a filtered view', '/?show=projects,hackathons'],
  ] as const) {
    test(`reaches the last stop at the end of the list: ${name}`, async ({ page }) => {
      await openHome(page, path)
      await page.evaluate(() => window.scrollTo(0, document.getElementById('journey')!.getBoundingClientRect().top + window.scrollY))
      // To the end of the list: inside the timeline when it scrolls by itself, else the page.
      await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('[data-line-scroll]')!
        if (box.scrollHeight > box.clientHeight + 1 && getComputedStyle(box).overflowY !== 'visible') box.scrollTop = box.scrollHeight
        else document.querySelector('#journey ol > li:last-child')!.scrollIntoView({ block: 'end' })
      })
      await settled(page, 700)
      const result = await page.evaluate(() => {
        const rows = [...document.querySelectorAll<HTMLElement>('#journey ol > li')]
        const last = rows.map((r) => r.dataset.row).lastIndexOf('stop')
        const lastBranch = rows.map((r) => r.dataset.row).lastIndexOf('branch')
        const end = Math.max(last, lastBranch)
        const pieces = rows.slice(0, end + 1).flatMap((r) => [...r.querySelectorAll<HTMLElement>('[data-draw="main"]')])
        const notWhole = pieces.filter((p) => !['none', '1', '1 1'].includes(getComputedStyle(p).scale)).length
        // The last stop's mark sits on the main line: a main piece in its row runs through its centre.
        const row = rows[end]
        const mark = row.querySelector<HTMLElement>('[data-seg="mark"]')!.getBoundingClientRect()
        const centre = mark.top + mark.height / 2
        const through = [...row.querySelectorAll<HTMLElement>('[data-draw="main"]')].some((p) => {
          const r = p.getBoundingClientRect()
          return r.top <= centre + 1 && r.bottom >= centre - 1 && r.height > 0
        })
        return { pieces: pieces.length, notWhole, through }
      })
      expect(result.pieces).toBeGreaterThan(3)
      expect(result.notWhole).toBe(0)
      expect(result.through).toBe(true)
    })
  }
})

test.describe('the hero', () => {
  test('has a cue button that pulses three times at most and stops once the page scrolls', async ({ page }) => {
    await openHome(page)
    const cue = page.getByRole('button', { name: 'Ride my journey' })
    await expect(cue).toBeVisible()
    expect((await cue.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expect(cue).toHaveAttribute('data-cue', 'pulse')
    const ring = () => cue.evaluate((el) => {
      const s = getComputedStyle(el, '::before')
      return { name: s.animationName, count: s.animationIterationCount, duration: s.animationDuration }
    })
    expect(await ring()).toEqual({ name: 'hero-cue-ring', count: '3', duration: '2.5s' })
    expect(await page.locator('.hero-cue-arrow').evaluate((el) => getComputedStyle(el).animationName)).toBe('hero-cue-arrow')
    await page.evaluate(() => window.scrollBy(0, 1))
    await expect(cue).toHaveAttribute('data-cue', 'still')
    expect((await ring()).name).toBe('none')
  })

  test('has no pulse for people who ask for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openHome(page)
    const cue = page.getByRole('button', { name: 'Ride my journey' })
    expect(await cue.evaluate((el) => getComputedStyle(el, '::before').animationName)).toBe('none')
  })

  test('the cue, the primary button and the top bar link all land the journey at the top of the window', async ({ page }) => {
    await openHome(page)
    const J = await journeyTop(page)
    const links = [page.getByRole('button', { name: 'Ride my journey' }), page.getByRole('link', { name: 'Ride my journey' })]
    if (!isPhone(page)) links.push(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My journey' }))
    for (const link of links) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await settled(page, 300)
      await link.click()
      await settled(page)
      expect(await scrollY(page)).toBe(J)
      await expect(page.getByRole('heading', { name: 'My journey' })).toBeFocused()
    }
  })
})

test.describe('the snap between the hero and My journey', () => {
  test('a small scroll down from the hero glides to the journey; a small scroll up from its top glides back', async ({ page }) => {
    await openHome(page)
    const hero = await heroSnapTop(page)
    await page.evaluate((y) => window.scrollTo(0, y), hero)
    await settled(page, 400)
    await gesture(page, 'down')
    // Gliding, not jumping: partway there first.
    await page.waitForTimeout(150)
    const partway = await scrollY(page)
    await settled(page)
    const J = await journeyTop(page)
    expect(await scrollY(page)).toBe(J)
    expect(partway).toBeGreaterThan(hero)
    expect(partway).toBeLessThan(J)

    await gesture(page, 'up')
    await settled(page)
    expect(await scrollY(page)).toBe(hero)
  })

  test('the keyboard snaps too: Page Down from the hero, Up from the journey top', async ({ page }) => {
    test.skip(isPhone(page), 'no keyboard on a phone')
    await openHome(page)
    await page.keyboard.press('PageDown')
    await settled(page)
    expect(await scrollY(page)).toBe(await journeyTop(page))
    await page.keyboard.press('ArrowUp')
    await settled(page)
    expect(await scrollY(page)).toBe(0)
  })

  test('never rests halfway: a stop between the two goes to the nearer one', async ({ page }) => {
    await openHome(page)
    const hero = await heroSnapTop(page)
    const J = await journeyTop(page)
    await page.evaluate((y) => window.scrollTo(0, y), hero + Math.round((J - hero) * 0.7))
    await settled(page, 1200)
    expect(await scrollY(page)).toBe(J)
  })

  test('does not snap between My journey and My toolkit, or below', async ({ page }) => {
    await openHome(page)
    const toolkitTop = await page.evaluate(() => Math.round(document.getElementById('toolkit')!.getBoundingClientRect().top + window.scrollY))
    const start = toolkitTop - 300
    await page.evaluate((y) => window.scrollTo(0, y), start)
    await settled(page, 400)
    await gesture(page, 'down')
    await settled(page)
    const afterDown = await scrollY(page)
    expect(afterDown).toBeGreaterThan(start)
    await gesture(page, 'up')
    await settled(page)
    const afterUp = await scrollY(page)
    // Wherever the page came to rest, it was not pulled to the journey's top or the hero.
    expect(afterUp).toBeLessThan(afterDown)
    expect(afterUp).toBeGreaterThan(await journeyTop(page))
  })

  test('jumps without gliding for people who ask for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openHome(page)
    const hero = await heroSnapTop(page)
    await page.evaluate((y) => window.scrollTo(0, y), hero)
    await settled(page, 300)
    await gesture(page, 'down')
    await page.waitForTimeout(80)
    expect(await scrollY(page)).toBe(await journeyTop(page))
  })
})

test.describe('the lanes', () => {
  test('are 28px apart on a desktop (14px on a phone), 4px wide, and the cards start 48px (20px) from the rail', async ({ page }) => {
    await openHome(page, '/?view=all')
    const m = await page.evaluate(() => {
      const ol = document.querySelector<HTMLElement>('#journey ol')!
      const s = getComputedStyle(ol)
      const li = [...ol.querySelectorAll<HTMLElement>(':scope > li')].find((r) => r.querySelector('[data-card]'))!
      const rail = li.querySelector<HTMLElement>('[aria-hidden="true"]')!.getBoundingClientRect()
      const card = li.querySelector<HTMLElement>('[data-card]')!.getBoundingClientRect()
      // Two straight pieces in neighbouring lanes of one row.
      const lanes = [...ol.querySelectorAll<HTMLElement>('[data-seg="rail"]')].map((p) => ({ l: Number(p.style.getPropertyValue('--l')), x: p.getBoundingClientRect().left, w: p.getBoundingClientRect().width, row: p.closest('li') }))
      const pair = lanes.flatMap((a) => lanes.filter((b) => b.row === a.row && b.l === a.l + 1).map((b) => b.x - a.x))[0]
      return { gap: s.getPropertyValue('--gap').trim(), r: s.getPropertyValue('--r').trim(), between: Math.round(card.left - rail.right), pair: Math.round(pair), width: Math.round(lanes[0].w) }
    })
    const phone = isPhone(page)
    expect(m.gap).toBe(phone ? '14px' : '28px')
    expect(m.r).toBe(phone ? '9px' : '14px')
    expect(m.pair).toBe(phone ? 14 : 28)
    expect(m.width).toBe(4)
    expect(m.between).toBe(phone ? 20 : 48)
    // Nothing scrolls sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
})

test.describe('the toolkit split view', () => {
  const results = (page: Page) => page.locator('[data-tk-results]')
  const chip = (page: Page, name: string) => page.locator('#toolkit').getByRole('button', { name: new RegExp(`^${name} \\d+ stops?$`) })

  test('opens, switches, closes (Close, the chip again, Escape) and follows Back/Forward', async ({ page }) => {
    await openHome(page)
    await page.locator('#toolkit').scrollIntoViewIfNeeded()
    await chip(page, 'Python').click()
    await expect(page).toHaveURL(/[?&]tk=Python(&|#|$)/)
    const heading = results(page).getByRole('heading', { level: 3 })
    await expect(heading).toHaveText(/^\d+ stops where I used Python$/)
    await expect(heading).toBeFocused()
    await expect(chip(page, 'Python')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#toolkit [aria-live="polite"]')).toHaveText(/stops where I used Python\./)

    if (!isPhone(page)) {
      // Side by side: the list of skills about 300px wide, both columns the same height, each scrolling by itself.
      const box = await page.locator('[data-tk-skills]').boundingBox()
      const right = await results(page).boundingBox()
      expect(Math.round(box!.width)).toBe(300)
      expect(Math.abs(box!.height - right!.height)).toBeLessThan(2)
      expect(right!.x).toBeGreaterThan(box!.x + box!.width)
      for (const el of [page.locator('[data-tk-skills]'), results(page)]) expect(await el.evaluate((e) => getComputedStyle(e).overflowY)).toBe('auto')
    }

    await results(page).getByRole('button', { name: 'Everything' }).click()
    await expect(page).toHaveURL(/tkview=all/)
    const all = await results(page).getByRole('link').count()
    await chip(page, 'React').click()
    await expect(heading).toHaveText(/where I used React$/)
    await expect(page).toHaveURL(/tk=React&tkview=all/)
    expect(await results(page).getByRole('link').count()).not.toBe(all)

    await page.goBack()
    await expect(heading).toHaveText(/where I used Python$/)
    await page.keyboard.press('Escape')
    await expect(results(page)).toHaveCount(0)
    await expect(page).not.toHaveURL(/tk=/)

    await chip(page, 'Python').click()
    await chip(page, 'Python').click()
    await expect(results(page)).toHaveCount(0)
    await expect(chip(page, 'Python')).toBeFocused()

    await chip(page, 'Docker').click()
    await page.locator('#toolkit').getByRole('button', { name: 'Close' }).click()
    await expect(results(page)).toHaveCount(0)
    await expect(chip(page, 'Docker')).toBeFocused()
    await page.goBack()
    await expect(heading).toHaveText(/where I used Docker$/)
    await page.goForward()
    await expect(results(page)).toHaveCount(0)
  })

  test('a block opens its case file', async ({ page }) => {
    await openHome(page, '/?tk=LangGraph')
    const first = results(page).getByRole('link').first()
    const href = await first.getAttribute('href')
    expect(href).toMatch(/^\/(projects|work|file)\//)
    await first.click()
    await expect(page).toHaveURL(new RegExp(`${href}$`))
  })

  test('on a phone: one sticky row of chips that scrolls sideways, the stops below it', async ({ page }) => {
    test.skip(!isPhone(page), 'phones only')
    await openHome(page, '/?tk=Python#toolkit')
    const row = page.locator('[data-tk-skills]')
    const style = await row.evaluate((e) => ({ position: getComputedStyle(e).position, overflowX: getComputedStyle(e).overflowX, wraps: e.scrollWidth > e.clientWidth }))
    expect(style).toEqual({ position: 'sticky', overflowX: 'auto', wraps: true })
    const rowBox = await row.boundingBox()
    expect(rowBox!.height).toBeLessThan(80)
    expect((await results(page).boundingBox())!.y).toBeGreaterThan(rowBox!.y + rowBox!.height - 1)
    // It stays at the top while the stops scroll under it.
    await page.evaluate(() => window.scrollBy(0, 600))
    await settled(page, 300)
    expect(Math.round((await row.boundingBox())!.y)).toBe(0)
  })
})

test.describe('the footer reveal', () => {
  test('holds the terminus behind the page where it fits, and lets it scroll normally where it does not', async ({ page }) => {
    await openHome(page)
    const fits = await page.evaluate(() => window.innerWidth >= 768 && document.getElementById('terminus')!.offsetHeight <= window.innerHeight)
    await expect(page.locator('[data-reveal]')).toHaveCount(fits ? 1 : 0)
    expect(await page.locator('#terminus').evaluate((e) => getComputedStyle(e).position)).toBe(fits ? 'sticky' : 'static')
    if (!fits) return
    // Halfway: the page's bottom edge, lifted, covers the top of the terminus, which sits at the bottom of the window.
    const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
    const half = await page.evaluate(() => document.getElementById('terminus')!.offsetHeight / 2)
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(max - half))
    await settled(page, 300)
    const m = await page.evaluate(() => ({
      body: document.querySelector('[data-page-body]')!.getBoundingClientRect().bottom,
      terminus: document.getElementById('terminus')!.getBoundingClientRect(),
      vh: window.innerHeight,
    }))
    expect(Math.round(m.terminus.bottom)).toBe(m.vh)
    expect(m.body).toBeGreaterThan(m.terminus.top + 50)
  })

  test('is off on a short window', async ({ page }) => {
    test.skip(isPhone(page), 'desktop only')
    await page.setViewportSize({ width: 1440, height: 640 })
    await openHome(page)
    await expect(page.locator('[data-reveal]')).toHaveCount(0)
  })

  test('"Contact me" lands on the terminus: all of it where it sits behind the page, its top elsewhere', async ({ page }) => {
    await page.goto('/#terminus')
    await settled(page, 600)
    const m = await page.evaluate(() => ({
      y: Math.round(window.scrollY),
      max: Math.round(document.documentElement.scrollHeight - window.innerHeight),
      top: Math.round(document.getElementById('terminus')!.getBoundingClientRect().top),
      reveal: !!document.querySelector('[data-reveal]'),
    }))
    if (m.reveal) expect(m.y).toBe(m.max)
    else expect(Math.abs(m.top)).toBeLessThanOrEqual(1)
    await expect(page.getByRole('heading', { name: 'Next stop: your team?' })).toBeInViewport()
  })
})

test('"Copy email" copies the address and says so', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openHome(page, '/#terminus')
  const button = page.getByRole('button', { name: 'Copy email' })
  await button.click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect(page.locator('#terminus [role="status"]')).toHaveText('Email address copied.')
  const email = await page.locator('#terminus a[href^="mailto:"]').last().textContent()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email)
})
