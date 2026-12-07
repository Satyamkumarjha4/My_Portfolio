import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Terminus from './Terminus'
import { site } from '../../../config/site'

const renderTerminus = (photos: readonly string[] = []) =>
  render(
    <MemoryRouter>
      <Terminus photos={photos} />
    </MemoryRouter>,
  )

afterEach(() => vi.restoreAllMocks())

describe('the terminus', () => {
  it('is the page footer, named by its headline, with every word from site.ts', () => {
    renderTerminus()
    const footer = screen.getByRole('contentinfo')
    expect(footer).toHaveAttribute('id', 'terminus')
    const heading = within(footer).getByRole('heading', { level: 2, name: site.terminus.headline })
    expect(footer).toHaveAttribute('aria-labelledby', heading.id)
    for (const text of [site.terminus.label, site.terminus.line, site.terminus.workOnTitle, ...site.terminus.workOn, site.location]) {
      expect(within(footer).getByText(text)).toBeInTheDocument()
    }
  })

  it('reads top to bottom: the colophon, then the card with its panel; label, headline, line, then the buttons', () => {
    renderTerminus()
    const footer = screen.getByRole('contentinfo')
    const order = [
      within(footer).getByText(/last updated/),
      within(footer).getByText(site.terminus.label),
      within(footer).getByRole('heading', { level: 2 }),
      within(footer).getByText(site.terminus.line),
      within(footer).getByRole('link', { name: /^Email me/ }),
      within(footer).getByRole('link', { name: /^Download résumé/ }),
      within(footer).getByRole('heading', { level: 3, name: 'What I work on' }),
      within(footer).getByRole('list', { name: 'Contact' }),
      within(footer).getByText(site.location),
    ]
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING, String(i)).toBeTruthy()
  })

  describe('the colophon: credit · stack · last updated, each optional part left out with its separator when empty', () => {
    const footer = site.footer as { credit?: string; stack?: string }
    const saved = { ...footer }
    afterEach(() => {
      delete footer.credit
      delete footer.stack
      Object.assign(footer, saved)
    })
    const colophon = () => document.querySelector('.term-colophon')!.textContent

    // vitest.config.ts sets the build date to 2026-01-02.
    it.each([
      ['both set', { credit: 'Built by Satyam', stack: 'React, Vite' }, 'Built by Satyam · React, Vite · last updated Jan 2026'],
      ['only the credit', { credit: 'Built by Satyam' }, 'Built by Satyam · last updated Jan 2026'],
      ['only the stack', { stack: 'React, Vite' }, 'React, Vite · last updated Jan 2026'],
      ['neither', {}, 'last updated Jan 2026'],
    ])('%s', (_, parts, line) => {
      delete footer.credit
      delete footer.stack
      Object.assign(footer, parts)
      renderTerminus()
      // Exactly these parts: no empty one, no doubled or dangling " · ".
      expect(colophon()).toBe(line)
    })

    it('site.json has neither (they were "." placeholders)', () => {
      expect(saved).toEqual({})
    })
  })

  it('offers email (mailto and Copy), the résumé, LinkedIn and GitHub, and no phone number', () => {
    renderTerminus()
    expect(screen.getByRole('link', { name: /^Email me/ })).toHaveAttribute('href', `mailto:${site.email}`)
    expect(screen.getByRole('link', { name: site.email })).toHaveAttribute('href', `mailto:${site.email}`)
    expect(screen.getByRole('button', { name: 'Copy email address' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Download résumé/ })).toHaveAttribute('href', site.resumeUrl)
    const tiles = within(screen.getByRole('list', { name: 'Contact' }))
    expect(tiles.getByRole('link', { name: new RegExp(`^LINKEDIN\\s*${site.linkedin.handle}`) })).toHaveAttribute('href', site.linkedin.url)
    expect(tiles.getByRole('link', { name: new RegExp(`^GITHUB\\s*${site.github.handle}`) })).toHaveAttribute('href', site.github.url)
    expect(document.querySelector('a[href^="tel:"]')).toBeNull()
  })

  it('the résumé button has a short label for narrow screens; its name is always the full label', () => {
    renderTerminus()
    const resume = screen.getByRole('link', { name: `${site.terminus.resumeLabel} (opens in a new tab)` })
    expect(resume).toHaveAttribute('target', '_blank')
    // Both labels are there; index.css shows one by width (the short one under 400px).
    expect(within(resume).getByText(site.terminus.resumeLabel)).toHaveClass('term-resume-long')
    expect(within(resume).getByText(site.terminus.resumeShortLabel)).toHaveClass('term-resume-short')
    // The visible words are in the name, so a voice command can say either.
    expect(resume.getAttribute('aria-label')!.toLowerCase()).toContain(site.terminus.resumeShortLabel.toLowerCase())
  })

  it('Copy puts the address on the clipboard and says "Copied"; a blocked clipboard says what to do instead', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    renderTerminus()
    await userEvent.click(screen.getByRole('button', { name: 'Copy email address' }))
    expect(writeText).toHaveBeenCalledWith(site.email)
    expect(screen.getByRole('button', { name: 'Copied' })).toHaveTextContent('Copied')
    expect(screen.getByRole('status')).toHaveTextContent('Email copied')

    writeText.mockRejectedValue(new Error('blocked'))
    await userEvent.click(screen.getByRole('button', { name: 'Copied' }))
    expect(screen.getByRole('status')).toHaveTextContent('Copy is blocked here; select the address instead')
    expect(screen.getByRole('button', { name: /Select it/ })).toBeInTheDocument()
  })

  it('says when the site was built, in one line with no links (the floating button goes to the top)', () => {
    renderTerminus()
    // vitest.config.ts sets the build date to 2026-01-02.
    // site.json has no credit or stack (both optional), so the line is just the date.
    const colophon = screen.getByText('last updated Jan 2026')
    expect(colophon).toHaveClass('term-colophon')
    expect(colophon.querySelector('a')).toBeNull()
    expect(screen.queryByRole('link', { name: /source/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /back to the top/i })).toBeNull()
    expect(document.querySelector('a[href*="My_Portfolio"]')).toBeNull()
  })

  it('shows the photo with its alt text when the file is there, and the plain card when it is not', () => {
    const { container, unmount } = renderTerminus()
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-terminus-card]')).toBeInTheDocument()
    unmount()
    const again = renderTerminus([site.terminus.photo.src, site.terminus.photo.small])
    const img = again.container.querySelector('img')
    expect(img).toHaveAttribute('src', site.terminus.photo.src)
    expect(img).toHaveAttribute('alt', site.terminus.photo.alt)
    expect(img?.getAttribute('srcset')).toContain(`${site.terminus.photo.small} 960w`)
    expect(img).toHaveAttribute('width', String(site.terminus.photo.width))
    expect(img).toHaveAttribute('height', String(site.terminus.photo.height))
  })

  it('loads the photo only once the toolkit is within one screen of the window, or above it', () => {
    let notify: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {}
    const options: IntersectionObserverInit[] = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: Partial<IntersectionObserverEntry>[]) => void, o: IntersectionObserverInit) {
          notify = cb
          options.push(o)
        }
        observe() {}
        disconnect() {}
      },
    )
    const toolkit = document.body.appendChild(Object.assign(document.createElement('section'), { id: 'toolkit' }))
    try {
      const photo = () => document.querySelector(`img[src="${site.terminus.photo.src}"]`)
      const at = (isIntersecting: boolean, bottom: number) => act(() => notify([{ isIntersecting, boundingClientRect: { bottom } as DOMRect }]))
      const { unmount } = renderTerminus([site.terminus.photo.src, site.terminus.photo.small])
      // One screen below the window counts as near.
      expect(options[0].rootMargin).toBe('0px 0px 100% 0px')
      expect(photo()).toBeNull()
      at(false, 3000)
      expect(photo()).toBeNull()
      at(true, 900)
      expect(photo()).toBeInTheDocument()
      unmount()
      // A link straight to the footer: the toolkit is already above the window.
      renderTerminus([site.terminus.photo.src, site.terminus.photo.small])
      expect(photo()).toBeNull()
      at(false, -200)
      expect(photo()).toBeInTheDocument()
      // A link to the footer starts it at once, before its glide gets there.
      cleanup()
      renderTerminus([site.terminus.photo.src, site.terminus.photo.small])
      const link = document.body.appendChild(Object.assign(document.createElement('a'), { href: '/#terminus', textContent: 'Contact me' }))
      act(() => link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })))
      link.remove()
      expect(photo()).toBeInTheDocument()
    } finally {
      toolkit.remove()
      vi.unstubAllGlobals()
    }
  })

  it('is held behind the page only when the photo keeps 70px above the panel', () => {
    const size = (card: number, panel: number) => {
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('data-terminus-card') ? card : 0
      })
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('data-terminus-panel') ? panel : 0
      })
    }
    size(700, 500)
    const { unmount } = renderTerminus()
    expect(screen.getByRole('contentinfo')).toHaveAttribute('data-pin')
    unmount()
    vi.restoreAllMocks()

    size(560, 500)
    vi.useFakeTimers()
    renderTerminus()
    expect(screen.getByRole('contentinfo')).not.toHaveAttribute('data-pin')
    // A resize measures again.
    vi.restoreAllMocks()
    size(900, 500)
    act(() => {
      window.dispatchEvent(new Event('resize'))
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByRole('contentinfo')).toHaveAttribute('data-pin')
    vi.useRealTimers()
  })

  it('opens external links in a new tab and says so', () => {
    renderTerminus()
    for (const link of screen.getAllByRole('link').filter((a) => a.getAttribute('target') === '_blank')) {
      expect(link).toHaveAttribute('rel', 'noreferrer')
      expect(link).toHaveAccessibleName(/\(opens in a new tab\)$/)
    }
  })
})
