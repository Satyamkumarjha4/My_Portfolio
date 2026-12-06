import { expect, test } from '@playwright/test'

// The case file in a real browser: its sheet's scrollbar on its own paper, in both themes.

test.skip(({ isMobile }) => isMobile, 'sets its own viewports: runs in the desktop project')

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the sheet's scrollbar: the paper's colour for the track, the muted ink for the thumb, thin (${colorScheme})`, async ({ page }) => {
    // Less motion: no page flip, so the sheet is not copied mid-turn.
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    // The Stack sheet is long enough to scroll.
    await page.goto('/projects/socra')
    await page.getByRole('tab', { name: /Stack/ }).click()
    const sheet = page.getByRole('region', { name: 'Sheet content' })
    await expect(sheet).toBeVisible()
    // Wait until the sheet has laid out its content.
    await expect.poll(() => sheet.evaluate((el) => el.scrollHeight > el.clientHeight + 100)).toBe(true)
    const s = await sheet.evaluate((el) => {
      const cs = getComputedStyle(el)
      const root = getComputedStyle(document.documentElement)
      return {
        color: cs.scrollbarColor,
        width: cs.scrollbarWidth,
        scheme: cs.colorScheme,
        paper: root.getPropertyValue('--file-paper').trim(),
        muted: root.getPropertyValue('--file-muted').trim(),
        bg: getComputedStyle(el.closest('[data-paper]')!).backgroundColor,
        scrolls: el.scrollHeight > el.clientHeight,
      }
    })
    expect(s.scrolls).toBe(true)
    expect(s.width).toBe('thin')
    expect(s.scheme).toBe('light')
    expect(s.color).toBe(`${rgb(s.muted)} ${rgb(s.paper)}`)
    // The track is the sheet's own background, whatever the page's theme.
    expect(s.bg).toBe(rgb(s.paper))
    // The thumb stands out from the track: at least 3:1.
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    }
    expect((lum(s.paper) + 0.05) / (lum(s.muted) + 0.05)).toBeGreaterThan(3)
    // A mouse can still drag it: the wheel and a scroll move the sheet.
    await sheet.hover()
    await page.mouse.wheel(0, 400)
    await expect.poll(() => sheet.evaluate((el) => el.scrollTop)).toBeGreaterThan(100)
  })
}

// The cover's description: most of the text column (68ch at most from sm, the full column on
// phones), the same size and line height, and clear of every other part of the cover.
for (const [width, height] of [
  [390, 844],
  [700, 800],
  [1024, 768],
  [1280, 800],
  [1440, 900],
]) {
  test(`the cover's description is wide and runs into nothing, ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    for (const path of ['/work/astro/core', '/work/astro/jyotiq', '/projects/socra']) {
      await page.goto(path)
      const tagline = page.locator('[data-cover-tagline]')
      await expect(tagline).toBeVisible()
      const r = await tagline.evaluate((el) => {
        const cs = getComputedStyle(el)
        const ch = (() => {
          const probe = document.createElement('span')
          probe.textContent = '0'.repeat(100)
          probe.style.cssText = `font: ${cs.font}; font-stretch: ${cs.fontStretch}; position: absolute; visibility: hidden; white-space: nowrap`
          el.append(probe)
          const w = probe.getBoundingClientRect().width / 100
          probe.remove()
          return w
        })()
        const column = el.parentElement!.getBoundingClientRect()
        const t = el.getBoundingClientRect()
        // Every other visible part of the sheet's content, and the paper clip.
        const others = [...el.closest('[data-sheet-scroll]')!.querySelectorAll<HTMLElement>('h2, dl, dl > div, p, ul, li, a, button')]
          .filter((o) => o !== el && !o.contains(el) && !el.contains(o) && o.checkVisibility() && o.getBoundingClientRect().height > 0)
          .map((o) => ({ name: `${o.tagName} ${(o.textContent ?? '').trim().slice(0, 20)}`, r: o.getBoundingClientRect() }))
        const hits = others.filter(({ r: o }) => o.left < t.right && o.right > t.left && o.top < t.bottom && o.bottom > t.top).map((o) => o.name)
        return { maxWidth: cs.maxWidth, fontSize: cs.fontSize, lineHeight: cs.lineHeight, width: t.width, column: column.width, ch, hits, inColumn: t.left >= column.left - 1 && t.right <= column.right + 1 }
      })
      expect(r.hits, `${path} overlaps`).toEqual([])
      expect(r.inColumn, path).toBe(true)
      if (width >= 640) {
        // 68ch, between 65 and 72 of the font's own zeros.
        const chs = parseFloat(r.maxWidth) / r.ch
        expect(chs, path).toBeGreaterThanOrEqual(65)
        expect(chs, path).toBeLessThanOrEqual(72)
        expect(r.fontSize).toBe('21px')
        // As wide as the column, or 68ch of its font, whichever is narrower (a short line is shorter).
        expect(r.width, path).toBeLessThanOrEqual(Math.min(r.column, 72 * r.ch) + 1)
      } else {
        expect(r.maxWidth).toBe('none')
        expect(r.fontSize).toBe('18px')
      }
      expect(parseFloat(r.lineHeight) / parseFloat(r.fontSize)).toBeCloseTo(1.4, 2)
    }
  })
}
