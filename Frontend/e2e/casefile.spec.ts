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
