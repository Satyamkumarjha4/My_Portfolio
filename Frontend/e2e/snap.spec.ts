import fs from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { site } from '../src/config/site'

// In a real browser: the glides between the hero and "My journey" (from the journey down the page
// scrolls freely, eased by Lenis on a wheel), the toolkit's split view, and the terminus revealed
// from behind the page; at a desktop window, a narrow window (the journey a normal section) and a
// phone. Each size sets its own viewport, so these run in the desktop project only.

const SIZES = [
  { name: 'desktop 1280×800', width: 1280, height: 800, oneScreen: true },
  { name: 'narrow 700×800', width: 700, height: 800, oneScreen: false },
  { name: 'phone 390×844', width: 390, height: 844, oneScreen: false },
]
// The glide is 600ms; a wheel this long after the last one is a new gesture.
const GLIDE = 750

interface Geo {
  y: number
  J: number
  T: number
  E: number
  max: number
  list: { top: number; max: number }
  oneScreen: boolean
}
const geo = (page: Page): Promise<Geo> =>
  page.evaluate(() => {
    const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))
    const top = (id: string) => Math.round(document.getElementById(id)!.getBoundingClientRect().top + scrollY - hh)
    const T = top('toolkit')
    const list = document.querySelector<HTMLElement>('[data-line-scroll]')!
    return {
      y: Math.round(scrollY),
      J: top('journey'),
      T,
      E: Math.round(T - (innerHeight - hh)),
      max: document.documentElement.scrollHeight - innerHeight,
      list: { top: Math.round(list.scrollTop), max: list.scrollHeight - list.clientHeight },
      oneScreen: matchMedia('(min-width: 768px) and (min-height: 640px)').matches,
    }
  })

// Until the page stops moving: Lenis eases a wheel over several hundred ms, and its last frames
// move by less than a pixel (html.lenis-smooth until it lands).
const settle = async (page: Page) => {
  let last = -1
  for (let i = 0; i < 50; i++) {
    const { y, easing } = await page.evaluate(() => ({ y: scrollY, easing: document.documentElement.classList.contains('lenis-smooth') }))
    if (y === last && !easing) return
    last = y
    await page.waitForTimeout(80)
  }
}
// One wheel gesture over the middle of the window, then time for the glide it may start.
const wheel = async (page: Page, dy: number) => {
  await page.mouse.wheel(0, dy)
  await page.waitForTimeout(GLIDE)
  await settle(page)
}
const jump = async (page: Page, y: number) => {
  await settle(page)
  await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), y)
  await page.waitForTimeout(300)
}

test.skip(({ isMobile }) => isMobile, 'sets its own viewports: runs in the desktop project')

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    test.beforeEach(async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.mouse.move(size.width / 2, size.height / 2)
    })

    test('hero → journey: one small wheel glides the journey under the top bar; the cue stops pulsing', async ({ page }) => {
      const cue = page.locator('[data-cue]')
      if (size.height >= 600) await expect(cue).toHaveAttribute('data-cue', 'pulse')
      await wheel(page, 60)
      const g = await geo(page)
      expect(g.oneScreen).toBe(size.oneScreen)
      expect(g.y).toBe(g.J)
      await expect(cue).toHaveAttribute('data-cue', 'still')
      // The journey's top is right under the top bar.
      const bar = await page.locator('[data-topbar]').boundingBox()
      const journey = await page.locator('#journey').boundingBox()
      expect(Math.abs(journey!.y - (bar!.y + bar!.height))).toBeLessThanOrEqual(2)
    })

    test('the hero buttons glide to the same place', async ({ page }) => {
      for (const which of [0, 1]) {
        await jump(page, 0)
        const link = page.getByRole('link', { name: 'Ride my journey' }).nth(which)
        if (!(await link.isVisible())) continue
        await link.click()
        await page.waitForTimeout(GLIDE)
        const g = await geo(page)
        expect(g.y, `button ${which}`).toBe(g.J)
        await expect(page.getByRole('heading', { level: 2, name: 'My journey' })).toBeFocused()
      }
    })

    test('a link in the small-screen menu lands its section right under the top bar', async ({ page }) => {
      const menu = page.getByRole('button', { name: 'Open menu' })
      test.skip(!(await menu.isVisible()), 'the links are in the bar at this width')
      for (const [name, id] of [['My toolkit', 'T'], ['My journey', 'J']] as const) {
        await jump(page, 0)
        await menu.click()
        await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).filter({ visible: true }).click()
        await page.waitForTimeout(GLIDE)
        const g = await geo(page)
        expect(g.y, name).toBe(g[id])
      }
    })

    test('from the journey on into the toolkit and back up with no stop between them; up across the journey’s top stops there, then the hero', async ({ page }) => {
      await wheel(page, 60)
      let g = await geo(page)
      expect(g.y).toBe(g.J)
      if (size.oneScreen) {
        // Over the timeline, the wheel scrolls it and the page stays.
        const list = (await page.locator('[data-line-scroll]').boundingBox())!
        await page.mouse.move(list.x + list.width / 2, list.y + list.height / 2)
        await wheel(page, 300)
        g = await geo(page)
        expect(g.y).toBe(g.J)
        expect(g.list.top).toBeGreaterThan(200)
        // At its end, more wheel over it: the page goes on by about that much (no glide to the toolkit).
        await page.locator('[data-line-scroll]').evaluate((el) => (el.scrollTop = el.scrollHeight))
        await page.waitForTimeout(300)
        await wheel(page, 150)
        g = await geo(page)
        expect(g.y).toBeGreaterThan(g.J + 75)
        expect(g.y).toBeLessThan(g.T - 75)
      } else {
        // Inside the journey the page scrolls as usual; past its last row it goes on into the toolkit.
        await wheel(page, 300)
        g = await geo(page)
        expect(g.y).toBeGreaterThan(g.J + 200)
        await jump(page, g.E)
        await wheel(page, 150)
        g = await geo(page)
        expect(g.y).toBeGreaterThan(g.E + 75)
        expect(Math.abs(g.y - g.T)).toBeGreaterThan(4)
      }
      // Down through the toolkit's top and back up through it: no stop there, no swallowed wheel.
      await page.mouse.move(size.width / 2, size.height - 60)
      await jump(page, g.T - 100)
      await wheel(page, 200)
      g = await geo(page)
      expect(g.y).toBeGreaterThan(g.T + 50)
      await wheel(page, -200)
      g = await geo(page)
      expect(g.y).toBeLessThan(g.T - 50)
      // Going up across the journey's top stops there; up again: the hero.
      await page.mouse.move(size.width / 2, 120)
      await jump(page, g.J + 60)
      await wheel(page, -120)
      g = await geo(page)
      expect(g.y).toBe(g.J)
      if (size.oneScreen) await page.locator('[data-line-scroll]').evaluate((el) => (el.scrollTop = 0))
      await wheel(page, -100)
      expect((await geo(page)).y).toBe(0)
    })

    test('at the journey, a wheel outside the timeline: down, the page goes on; up, the hero', async ({ page }) => {
      test.skip(!size.oneScreen, 'the one-screen journey only')
      await wheel(page, 60)
      let g = await geo(page)
      expect(g.y).toBe(g.J)
      // Over the title, with the list at its top: the page scrolls on; the list is not moved.
      const title = (await page.getByRole('heading', { level: 2, name: 'My journey' }).boundingBox())!
      await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2)
      await wheel(page, 100)
      g = await geo(page)
      expect(g.y).toBeGreaterThan(g.J + 50)
      expect(g.y).toBeLessThan(g.T - 50)
      expect(g.list.top).toBe(0)
      // Back to the journey's top, the list part-way down; over the title again, up: the hero.
      await jump(page, g.J)
      await page.locator('[data-line-scroll]').evaluate((el) => (el.scrollTop = 400))
      await page.waitForTimeout(300)
      await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2)
      await wheel(page, -100)
      g = await geo(page)
      expect(g.y).toBe(0)
      expect(g.list.top).toBe(400)
    })

    test('at the journey, the scroll keys drive the timeline, then the page scrolls on', async ({ page }) => {
      test.skip(!size.oneScreen, 'the one-screen journey only')
      await wheel(page, 60)
      await page.getByRole('heading', { level: 2, name: 'My journey' }).focus()
      await page.keyboard.press('PageDown')
      await page.waitForTimeout(GLIDE)
      let g = await geo(page)
      expect(g.y).toBe(g.J)
      expect(g.list.top).toBeGreaterThan(200)
      await page.locator('[data-line-scroll]').evaluate((el) => (el.scrollTop = el.scrollHeight))
      await page.keyboard.press('PageDown')
      await page.waitForTimeout(GLIDE)
      await settle(page)
      g = await geo(page)
      expect(g.y).toBeGreaterThan(g.J + 100)
      // Home and End work as usual.
      await page.keyboard.press('End')
      await page.waitForTimeout(GLIDE)
      await settle(page)
      expect((await geo(page)).y).toBe(g.max)
      await page.keyboard.press('Home')
      await page.waitForTimeout(GLIDE)
      await settle(page)
      expect((await geo(page)).y).toBe(0)
    })

    test('Back from a case file returns to the same place in the journey', async ({ page }) => {
      await wheel(page, 60)
      if (size.oneScreen) await page.locator('[data-line-scroll]').evaluate((el) => (el.scrollTop = 600))
      else await jump(page, (await geo(page)).J + 900)
      await page.waitForTimeout(300)
      const before = await geo(page)
      const card = page.locator('#journey li a').filter({ visible: true }).nth(2)
      await card.evaluate((a) => (a as HTMLElement).click())
      await expect(page).not.toHaveURL(/\/$|\/#/)
      await page.goBack()
      await expect(page.getByRole('heading', { level: 2, name: 'My journey' })).toBeVisible()
      await page.waitForTimeout(400)
      const after = await geo(page)
      expect(after.y).toBe(before.y)
      expect(after.list.top).toBe(before.list.top)
    })

    test('from the footer, scrolling up runs through the toolkit with no stop at its top', async ({ page }) => {
      const { max, T } = await geo(page)
      await jump(page, max)
      // Up from the footer, wheel by wheel, until the toolkit's top is passed.
      let y = max
      for (let i = 0; i < 40 && y > T - 50; i++) {
        await wheel(page, -300)
        y = (await geo(page)).y
      }
      expect(y).toBeLessThan(T - 50)
      // The wheel that crosses the toolkit's top carries on: from 150px below it, 300px up ends
      // about 150px above it, not on it.
      await jump(page, T + 150)
      await wheel(page, -300)
      expect((await geo(page)).y).toBeLessThan(T - 100)
    })

    test('the main line is drawn to the last row, in Highlights and Everything', async ({ page }) => {
      for (const url of ['/', '/?view=all', '/?show=projects']) {
        await page.goto(url)
        const last = page.locator('ol[aria-label="My journey, newest first"] > li').last()
        await last.scrollIntoViewIfNeeded()
        await page.waitForTimeout(400)
        const rail = await last.evaluate((li) => {
          const seg = [...li.querySelectorAll<HTMLElement>('[data-seg="rail"]')].find((s) => s.style.getPropertyValue('--l') === '0')!
          const cs = getComputedStyle(seg)
          return { height: seg.getBoundingClientRect().height, scale: cs.scale, transform: cs.transform, opacity: cs.opacity, animation: cs.animationName }
        })
        expect(rail.height, url).toBeGreaterThan(10)
        expect([rail.scale, rail.transform, rail.opacity, rail.animation], url).toEqual(['none', 'none', '1', 'none'])
      }
    })

    test('the toolkit: open a skill, filter, Highlights/Everything, Escape', async ({ page }) => {
      const { T } = await geo(page)
      await jump(page, T)
      const toolkit = page.locator('#toolkit')
      const python = toolkit.getByRole('button', { name: /^Python\s*\d+\s*stops?$/ })
      await python.click()
      await page.waitForTimeout(GLIDE)
      const heading = page.getByRole('heading', { level: 3, name: /^\d+ stops where I used Python$/ })
      await expect(heading).toBeFocused()
      expect((await geo(page)).y).toBe(T)
      const blocks = page.getByRole('list', { name: 'Where I used Python, newest first' }).getByRole('link')
      const highlights = await blocks.count()
      await page.getByRole('group', { name: 'Filter these stops' }).getByRole('button', { name: /^Projects/ }).click()
      await expect(page.getByText(/^In projects · highlights · \d+ shown, newest first$/)).toBeVisible()
      await toolkit.getByRole('button', { name: 'Everything' }).click()
      await expect(page.getByText(/^In projects · everything · \d+ shown, newest first$/)).toBeVisible()
      expect(await blocks.count()).toBeGreaterThanOrEqual(1)
      await page.getByRole('group', { name: 'Filter these stops' }).getByRole('button', { name: /^All/ }).click()
      await toolkit.getByRole('button', { name: 'Highlights' }).click()
      await expect(blocks).toHaveCount(highlights)
      if (size.width < 768) {
        // Phones: one row of chips that sticks under the top bar (its solid bar holds it, so the row
        // itself can fade at its edges).
        const row = page.getByRole('list', { name: 'Skills' })
        await expect(row).toBeVisible()
        expect(await row.evaluate((el) => getComputedStyle(el.parentElement!).position)).toBe('sticky')
        expect(await row.evaluate((el) => el.classList.contains('chip-row'))).toBe(true)
      } else {
        // Two columns, each scrolling by itself; the left one 300px wide, the split box inside the window.
        const box = await page.locator('#toolkit [data-skill-scroll]').boundingBox()
        expect(Math.round(box!.width)).toBe(300)
        const results = await page.locator('[data-results]').boundingBox()
        expect(results!.y + results!.height).toBeLessThanOrEqual(size.height + 1)
      }
      await page.keyboard.press('Escape')
      await expect(page.locator('#toolkit')).not.toHaveAttribute('data-split')
      await expect(python).toBeFocused()
    })

    test('the footer waits behind the page: its bottom row is uncovered first', async ({ page }) => {
      const footer = page.locator('#terminus')
      await expect(footer).toHaveAttribute('data-pin')
      const { max } = await geo(page)
      const height = await footer.evaluate((el) => (el as HTMLElement).offsetHeight)
      // About 20% of the footer uncovered.
      await jump(page, max - height * 0.8)
      const shows = (name: RegExp | string, role: 'link' | 'heading') =>
        page.getByRole(role, { name }).first().evaluate((el) => {
          const r = el.getBoundingClientRect()
          const x = r.left + Math.min(20, r.width / 2)
          const y = r.top + r.height / 2
          if (y < 0 || y > innerHeight) return false
          const hit = document.elementFromPoint(x, y)
          return !!hit && (el === hit || el.contains(hit))
        })
      // The bottom row: the buttons beside the contacts; under 600px (one column) the last tile.
      const bottom = size.width < 600 ? /^GITHUB/ : /^Email me/
      expect(await shows(bottom, 'link')).toBe(true)
      expect(await shows(site.terminus.headline, 'heading')).toBe(false)
      // All the way down: everything is uncovered.
      await jump(page, max)
      expect(await shows(site.terminus.headline, 'heading')).toBe(true)
      expect(await shows(/^Email me/, 'link')).toBe(true)
    })
  })
}

// Stage 4c: main's bottom edge rises off the footer like a horizon (a clip-path dome and a glowing
// line along it), deep while the footer is covered and flat once it is open.
interface Edge {
  d: number | null // the dome's depth, read back from main's clip-path; null: no clip
  glow: number
}
const edge = (page: Page): Promise<Edge> =>
  page.evaluate(() => {
    const main = document.getElementById('main-content')!
    const clip = main.style.clipPath
    // path('M0 0 H{W} V{H} Q{W/2} {H-2d} 0 {H} Z'), however the browser spells it back.
    const n = clip ? (clip.match(/-?\d+(\.\d+)?/g) ?? []).map(Number) : []
    const svg = document.querySelector<SVGSVGElement>('svg.horizon')!
    return { d: n.length >= 6 ? (n[3] - n[5]) / 2 : null, glow: Number(getComputedStyle(svg).opacity) }
  })
// Is the middle of `el` the element hit there (or inside it)?
const hittable = (page: Page, selector: string, nth: 'first' | 'last' = 'first') =>
  page.evaluate(
    ([sel, which]) => {
      const all = [...document.querySelectorAll<HTMLElement>(sel)]
      const el = which === 'last' ? all.sort((a, b) => a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom).at(-1)! : all[0]
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return r.bottom > 0 && r.top < innerHeight && !!hit && (el === hit || el.contains(hit))
    },
    [selector, nth] as const,
  )
// A jump starts the spring (the scroll speed); this lets it come to rest.
const SETTLE = 900

for (const size of [SIZES[0], SIZES[2]]) {
  test.describe(`the horizon edge, ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    test('deep and glowing as the reveal starts; flat, no glow and no clip when the footer is open', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const { max } = await geo(page)
      const footer = await page.locator('#terminus').evaluate((el) => (el as HTMLElement).offsetHeight)
      const of = Math.min(footer, size.height)
      // About 8% of the footer uncovered.
      await jump(page, max - footer + of * 0.08)
      await page.waitForTimeout(SETTLE)
      let e = await edge(page)
      expect(e.d).not.toBeNull()
      expect(e.d!).toBeGreaterThan(size.width < 600 ? 40 : 60)
      expect(e.glow).toBe(1)
      // The toolkit's lowest skill, just above the edge, takes the pointer (not the footer under it).
      expect(await hittable(page, '#toolkit [data-skill]', 'last')).toBe(true)
      // The card is still settling: low, small and dimmed.
      const card = await page.locator('[data-terminus-card]').evaluate((el) => getComputedStyle(el).transform)
      expect(card).not.toBe('none')
      // Its transform does not make the page taller (the footer clips it).
      const docH = () => page.evaluate(() => document.documentElement.scrollHeight)
      const early = await docH()

      await jump(page, max)
      await page.waitForTimeout(SETTLE)
      e = await edge(page)
      expect(e.d).toBeNull()
      expect(await docH()).toBe(early)
      expect(e.glow).toBe(0)
      expect(await hittable(page, '#terminus a[href^="mailto:"].term-btn')).toBe(true)
      expect(await page.locator('[data-terminus-dim]').evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(0)
      await page.getByRole('link', { name: /^Email me/ }).click({ trial: true })
    })

    test('the lowest toolkit skill above the edge opens the split view', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const { max } = await geo(page)
      const footer = await page.locator('#terminus').evaluate((el) => (el as HTMLElement).offsetHeight)
      await jump(page, max - footer + Math.min(footer, size.height) * 0.08)
      await page.waitForTimeout(SETTLE)
      const name = await page.evaluate(() => {
        const all = [...document.querySelectorAll<HTMLElement>('#toolkit [data-skill]')]
        return all.sort((a, b) => a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom).at(-1)!.dataset.skill!
      })
      await page.locator(`#toolkit [data-skill="${name}"]`).click()
      await expect(page.locator(`#toolkit [data-skill="${name}"]`)).toHaveAttribute('aria-pressed', 'true')
    })
  })
}

test.describe('the horizon edge with less motion', () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  test('a fixed half-depth edge, the glow still shown, the card still', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const { max } = await geo(page)
    const footer = await page.locator('#terminus').evaluate((el) => (el as HTMLElement).offsetHeight)
    await jump(page, max - footer + 60)
    const e = await edge(page)
    expect(e.d).toBe(48)
    expect(e.glow).toBe(1)
    expect(await page.locator('[data-terminus-card]').evaluate((el) => getComputedStyle(el).transform)).toBe('none')
    await jump(page, max)
    expect((await edge(page)).d).toBe(48)
    expect((await edge(page)).glow).toBe(0)
  })
})

test.describe('reduced motion', () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })

  test('the snaps jump at once, and the cue does not pulse', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.locator('[data-cue]').evaluate((el) => getComputedStyle(el, '::before').animationName)).toBe('none')
    await page.mouse.move(640, 400)
    await page.mouse.wheel(0, 60)
    await page.waitForTimeout(60)
    const g = await geo(page)
    expect(g.y).toBe(g.J)
    await page.getByRole('link', { name: 'Contact me' }).click()
    await page.waitForTimeout(60)
    expect((await geo(page)).y).toBe((await geo(page)).max)
  })
})

test.describe('a link to the terminus', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test('/#terminus lands at the very end, with the headline in view', async ({ page }) => {
    await page.goto('/#terminus')
    await expect(page.getByRole('heading', { name: site.terminus.headline })).toBeInViewport()
    const g = await geo(page)
    expect(g.y).toBe(g.max)
  })
})

test('a resize keeps the journey under the top bar if the page rests there; elsewhere it is left alone', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.mouse.move(640, 400)
  await jump(page, (await geo(page)).J)
  for (const [width, height] of [[700, 800], [390, 844], [1024, 600], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(500)
    const g = await geo(page)
    expect(g.y, `journey at ${width}x${height}`).toBe(g.J)
  }
  // At the toolkit nothing snaps the page anywhere: the browser keeps the toolkit in view.
  await jump(page, (await geo(page)).T)
  for (const [width, height] of [[700, 800], [1024, 600], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(500)
    await expect(page.getByRole('heading', { level: 2, name: 'My toolkit' })).toBeInViewport()
    const g = await geo(page)
    expect(g.y, `toolkit at ${width}x${height}`).not.toBe(g.J)
  }
})

test('no line between the journey and the toolkit, at every size and in both themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [700, 800], [390, 844], [320, 640]]) {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      // From the journey's last element down to the toolkit's heading: no border, no rule element.
      const lines = await page.evaluate(() => {
        const found: string[] = []
        const journey = document.getElementById('journey')!
        const toolkit = document.getElementById('toolkit')!
        const head = toolkit.querySelector('[data-toolkit-head]')!
        const w = (el: Element, side: 'Top' | 'Bottom') => parseFloat(getComputedStyle(el)[`border${side}Width`])
        if (w(journey, 'Bottom')) found.push('journey bottom')
        if (w(toolkit, 'Top')) found.push('toolkit top')
        if (w(head, 'Top')) found.push('toolkit heading top')
        if (journey.nextElementSibling !== toolkit) found.push('something between the sections')
        return found
      })
      expect(lines, `${width}x${height} ${colorScheme}`).toEqual([])
    }
  }
})

test.describe('Lenis', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('eases the wheel (one instance on <html>), and is not started with less motion', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/\blenis\b/)
    expect(await page.evaluate(() => (window as unknown as { lenisVersion?: string }).lenisVersion)).toMatch(/^1\./)
    // A wheel below the journey moves the page over several frames, not at once.
    await jump(page, (await geo(page)).T)
    await page.mouse.move(640, 400)
    const from = (await geo(page)).y
    await page.mouse.wheel(0, 400)
    await page.waitForTimeout(50)
    const early = (await geo(page)).y
    await settle(page)
    const end = (await geo(page)).y
    expect(early).toBeLessThan(end)
    expect(end - from).toBeGreaterThan(300)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/)
  })

  test('the hero glide runs through Lenis and lands exactly; a case file’s sheet scrolls by itself', async ({ page }) => {
    await page.goto('/')
    await page.mouse.move(640, 400)
    await page.mouse.wheel(0, 60)
    await page.waitForTimeout(300)
    // Mid-glide: Lenis is scrolling, and a wheel now is ignored.
    expect(await page.evaluate(() => document.documentElement.classList.contains('lenis-scrolling'))).toBe(true)
    await page.mouse.wheel(0, 400)
    await page.waitForTimeout(GLIDE)
    await settle(page)
    const g = await geo(page)
    expect(g.y).toBe(g.J)
    await page.goto('/work/astro/core')
    const sheet = page.locator('[data-sheet-scroll]')
    await expect(sheet).toHaveAttribute('data-lenis-prevent', '')
  })
})

test('the footer panel holds its buttons, tiles and text at every width from 320 to 1440', async ({ page }) => {
  test.setTimeout(90_000)
  // Less motion: the card is not scaled while it settles, so its parts are measured at full size.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/#terminus')
  await expect(page.getByRole('heading', { name: site.terminus.headline })).toBeVisible()
  const over: string[] = []
  for (let width = 320; width <= 1440; width += 10) {
    await page.setViewportSize({ width, height: 800 })
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(40)
    const found = await page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('[data-terminus-panel]')!
      const card = panel.closest('[data-terminus-card]')!.getBoundingClientRect()
      const p = panel.getBoundingClientRect()
      const cs = getComputedStyle(panel)
      // Inside the panel's padding, half a pixel for rounding.
      const left = p.left + parseFloat(cs.paddingLeft) - 0.5
      const right = p.right - parseFloat(cs.paddingRight) + 0.5
      const out: string[] = []
      if (p.left < card.left - 0.5 || p.right > card.right + 0.5) out.push('the panel past the card')
      const parts = '.term-label, .term-headline, .term-line, .term-btn, .term-work, .term-points li, .term-tile, .term-tile > span, .term-copy, .term-city'
      for (const el of panel.querySelectorAll<HTMLElement>(parts)) {
        const r = el.getBoundingClientRect()
        if (r.left < left || r.right > right) out.push(`${el.className || el.tagName} by ${Math.round(Math.max(left - r.left, r.right - right))}px`)
      }
      // Text that runs out of its own box, unless it is cut with an ellipsis.
      for (const el of panel.querySelectorAll<HTMLElement>('.term-headline, .term-line, .term-btn, .term-points li, .term-tile strong, .term-tile > span > a, .term-copy, .term-city')) {
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis') out.push(`${el.className || el.tagName}'s text`)
      }
      const copy = panel.querySelector('.term-copy')!.getBoundingClientRect()
      const tile = panel.querySelector('.term-copy')!.closest('.term-tile')!.getBoundingClientRect()
      if (copy.right > tile.right - 1) out.push('Copy touches its tile’s edge')
      return out
    })
    if (found.length) over.push(`${width}px: ${found.join(', ')}`)
  }
  expect(over).toEqual([])
})

test('the home page never scrolls sideways, from 320 to 1440 wide', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const wide: string[] = []
  for (let width = 320; width <= 1440; width += 10) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForTimeout(30)
    const px = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (px > 0) wide.push(`${width}px: ${px}px sideways`)
  }
  expect(wide).toEqual([])
})

test('the hero caption counts every photo in site.ts that has a file, at every size', async ({ page }) => {
  const photos = site.photos.filter((p) => fs.existsSync(`public${p.src}`))
  expect(photos.length).toBeGreaterThan(1)
  for (const [width, height] of [[1440, 900], [1280, 800], [1024, 600], [700, 800], [390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const stack = page.getByRole('button', { name: 'Show the next photo' })
    const caption = page.getByText(/^Tap the stack · photo \d+ of \d+/)
    await expect(caption, `${width}x${height}`).toHaveText(new RegExp(`photo 1 of ${photos.length}:`))
    await expect(page.locator('[data-photo]')).toHaveCount(photos.length)
    for (let i = 2; i <= photos.length; i++) {
      await stack.click()
      await expect(caption).toHaveText(new RegExp(`photo ${i} of ${photos.length}: ${photos[i - 1].alt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
    }
    await stack.click()
    await expect(caption).toHaveText(new RegExp(`photo 1 of ${photos.length}:`))
  }
})

test('under 400px the résumé button reads “Résumé” and sits beside Email me; from 400 it reads in full', async ({ page }) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/#terminus')
  const resume = page.getByRole('link', { name: 'Download résumé (opens in a new tab)' })
  await expect(resume).toBeVisible()
  const wrong: string[] = []
  for (let width = 320; width <= 600; width += 10) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForTimeout(30)
    const r = await page.evaluate(() => {
      const [email, cv] = [...document.querySelectorAll<HTMLElement>('.term-btn')]
      return { text: cv.innerText.trim(), oneRow: Math.abs(email.getBoundingClientRect().top - cv.getBoundingClientRect().top) < 1 }
    })
    const short = width < 400
    if (r.text !== (short ? 'Résumé' : 'Download résumé') || (short && !r.oneRow)) wrong.push(`${width}px: “${r.text}”${r.oneRow ? '' : ', on its own row'}`)
  }
  expect(wrong).toEqual([])
})

test('the footer’s colophon is one line with no links, and leaves no gap where there is none', async ({ page }) => {
  // Less motion: the card is measured where it rests, not while it settles.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [[1280, 800], [700, 800], [390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/#terminus')
    const footer = page.locator('#terminus')
    await expect(footer.getByRole('heading', { name: site.terminus.headline })).toBeVisible()
    await expect(footer.getByRole('link', { name: /source|back to the top/i })).toHaveCount(0)
    const r = await page.evaluate(() => {
      const wrap = document.querySelector('.term-wrap')!.getBoundingClientRect()
      const colophon = document.querySelector<HTMLElement>('.term-colophon')!
      const card = document.querySelector('[data-terminus-card]')!.getBoundingClientRect()
      return { shown: colophon.offsetHeight > 0, line: colophon.offsetHeight, gap: card.top - wrap.top, links: colophon.querySelectorAll('a').length }
    })
    expect(r.links).toBe(0)
    if (width >= 600) {
      // One line of 12px (11px under 768) type, and its padding.
      expect(r.shown, `${width}`).toBe(true)
      expect(r.line, `${width}`).toBeLessThanOrEqual(36)
      expect(r.gap, `${width}`).toBeLessThanOrEqual(14 + 36 + 1)
    } else {
      // Phones never showed the line: the card starts right under the wrap's own padding.
      expect(r.shown, `${width}`).toBe(false)
      expect(Math.round(r.gap), `${width}`).toBe(14)
    }
  }
})

test('Copy email says Copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#terminus')
  await page.getByRole('button', { name: 'Copy email address' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Email copied' })).toBeVisible()
})
