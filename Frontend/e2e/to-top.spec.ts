import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// The floating "Back to the top" button of the home page (components/shell/BackToTop.tsx): hidden
// on the hero, shown past it, a glide to the top that leaves focus on the hero's heading, hidden
// under the menu and dialogs, absent from other pages, and never over anything in the footer.

test.skip(({ isMobile }) => isMobile, 'sets its own viewports: runs in the desktop project')

const button = (page: Page) => page.getByRole('button', { name: 'Back to the top' })
const jumpTo = async (page: Page, id: string) => {
  await page.evaluate((id) => {
    const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h'))
    window.scrollTo({ top: document.getElementById(id)!.getBoundingClientRect().top + scrollY - hh, behavior: 'instant' })
  }, id)
  await page.waitForTimeout(400)
}
const bottom = async (page: Page) => {
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(350)
}

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } })

    test.beforeEach(async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    })

    test('hidden on the hero, shown past it, hidden again back on the hero', async ({ page }) => {
      await expect(button(page)).toBeHidden()
      await jumpTo(page, 'journey')
      await expect(button(page)).toBeVisible()
      await expect(button(page)).toHaveAttribute('title', 'Back to the top')
      await bottom(page)
      await expect(button(page)).toBeVisible()
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await expect(button(page)).toBeHidden()
    })

    test('a click glides to the top (not a jump) and puts focus on the hero’s heading', async ({ page }) => {
      await bottom(page)
      const from = await page.evaluate(() => scrollY)
      await button(page).click()
      await page.waitForTimeout(200)
      const mid = await page.evaluate(() => scrollY)
      expect(mid).toBeGreaterThan(0)
      expect(mid).toBeLessThan(from)
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
      await expect(button(page)).toBeHidden()
      expect(new URL(page.url()).hash).toBe('')
    })

    test('Enter and Space work it too', async ({ page }) => {
      for (const key of ['Enter', ' ']) {
        await bottom(page)
        await button(page).focus()
        await expect(button(page)).toBeFocused()
        await page.keyboard.press(key)
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
      }
    })

    test('hidden while the phone menu, a case file or a dialog is open', async ({ page }) => {
      // Well past the hero: opening and closing the menu moves the page a little (its height changes).
      await jumpTo(page, 'toolkit')
      await expect(button(page)).toBeVisible()
      const menu = page.getByRole('button', { name: 'Open menu' })
      if (await menu.isVisible()) {
        await menu.click()
        await expect(button(page)).toBeHidden()
        await page.keyboard.press('Escape')
        await expect(button(page)).toBeVisible()
      }
      await page.evaluate(() => document.documentElement.classList.add('casefile-open'))
      await expect(button(page)).toBeHidden()
      await page.evaluate(() => document.documentElement.classList.remove('casefile-open'))
      await page.evaluate(() => {
        const d = Object.assign(document.createElement('div'), { id: 'fake-dialog' })
        d.setAttribute('role', 'dialog')
        d.setAttribute('aria-modal', 'true')
        document.body.append(d)
      })
      await expect(button(page)).toBeHidden()
      await page.evaluate(() => document.getElementById('fake-dialog')!.remove())
      await expect(button(page)).toBeVisible()
    })

    test('it sits under the top bar, and is hidden in print', async ({ page }) => {
      await jumpTo(page, 'journey')
      const z = await page.evaluate(() => ({
        button: Number(getComputedStyle(document.querySelector('.to-top')!).zIndex),
        bar: Number(getComputedStyle(document.querySelector('[data-topbar]')!).zIndex),
      }))
      expect(z.button).toBeLessThan(z.bar)
      await page.emulateMedia({ media: 'print' })
      await expect(button(page)).toBeHidden()
    })
  })
}

test('with less motion: a fade only, and the trip to the top is a jump', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const hidden = await page.locator('.to-top').evaluate((el) => getComputedStyle(el).translate)
  await jumpTo(page, 'journey')
  await expect(button(page)).toBeVisible()
  const shown = await page.locator('.to-top').evaluate((el) => ({ translate: getComputedStyle(el).translate, transition: getComputedStyle(el).transitionProperty }))
  // No slide: the same place hidden and shown, and only opacity (and visibility) change.
  expect(shown.translate).toBe(hidden)
  expect(shown.transition).not.toContain('translate')
  await bottom(page)
  await button(page).click()
  await page.waitForTimeout(50)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('the journey’s own scroll is where it was after a trip to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await jumpTo(page, 'journey')
  await page.locator('[data-line-scroll]').evaluate((el) => el.scrollTo({ top: 600, behavior: 'instant' }))
  await jumpTo(page, 'toolkit')
  await button(page).click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  expect(await page.locator('[data-line-scroll]').evaluate((el) => Math.round(el.scrollTop))).toBe(600)
})

test('not on other pages: a case file and the 404 page', async ({ page }) => {
  for (const path of ['/work/astro', '/no-such-page']) {
    await page.goto(path)
    await page.waitForTimeout(400)
    await expect(page.locator('.to-top')).toHaveCount(0)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe finds nothing wrong with the button where it shows (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    for (const place of ['journey', 'end']) {
      if (place === 'end') await bottom(page)
      else await jumpTo(page, place)
      await expect(button(page)).toBeVisible()
      const { violations } = await new AxeBuilder({ page }).include('.to-top').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      expect(violations.map((v) => v.id)).toEqual([])
    }
  })
}

// Everything the button must not cover that shows in the window: links, buttons, tiles, fields,
// and the footer's lines of text where the footer is uncovered.
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.to-top')!
    const b = el.getBoundingClientRect()
    const mainBottom = document.getElementById('main-content')!.getBoundingClientRect().bottom
    const hit = (r: DOMRect, from = -Infinity) => {
      const top = Math.max(r.top, from)
      return r.width > 1 && r.bottom > top && r.right > b.left && r.left < b.right && r.bottom > b.top && top < b.bottom
    }
    const found: string[] = []
    for (const o of document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, .term-tile')) {
      if (o === el || !o.checkVisibility()) continue
      // A footer item counts where the footer is uncovered; one in <main> where main shows.
      const inFooter = !!o.closest('#terminus')
      const r = o.getBoundingClientRect()
      if (inFooter ? hit(r, mainBottom) : o.closest('header') ? hit(r) : false) found.push((o.getAttribute('aria-label') ?? o.textContent ?? '').trim().slice(0, 24))
    }
    const walker = document.createTreeWalker(document.getElementById('terminus')!, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent?.trim() || n.parentElement?.closest('.sr-only, [role="status"]')) continue
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) if (hit(r, mainBottom)) found.push(`text “${n.textContent.trim().slice(0, 24)}”`)
    }
    return { found, shown: getComputedStyle(el).visibility === 'visible' }
  })

for (const theme of ['light', 'dark'] as const) {
  test(`covers nothing in the footer, revealed and mid-reveal, from 320 to 1440 wide (${theme})`, async ({ page }) => {
    test.setTimeout(120_000)
    // Less motion: the lift applies at once, and the card is measured where it rests.
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    const bad: string[] = []
    for (let width = 320; width <= 1440; width += 20) {
      await page.setViewportSize({ width, height: 800 })
      await bottom(page)
      let r = await overlaps(page)
      if (!r.shown) bad.push(`${width}px revealed: not shown`)
      if (r.found.length) bad.push(`${width}px revealed: ${r.found.join(', ')}`)
      // Half the footer uncovered.
      await page.evaluate(() => {
        const footer = Math.min(document.getElementById('terminus')!.offsetHeight, innerHeight)
        window.scrollTo({ top: document.documentElement.scrollHeight - innerHeight - footer / 2, behavior: 'instant' })
      })
      await page.waitForTimeout(150)
      r = await overlaps(page)
      if (r.found.length) bad.push(`${width}px mid-reveal: ${r.found.join(', ')}`)
    }
    expect(bad).toEqual([])
  })
}
