import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Home, { REVEAL_MEDIA } from './Home'
import { SECTIONS } from '../../config/sections'
import { site } from '../../config/site'
import { PAGE } from '../components/shell/page'

const scrollIntoView = () => vi.mocked(Element.prototype.scrollIntoView)
const renderHome = () =>
  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  )

beforeEach(() => {
  scrollIntoView().mockClear()
  window.history.replaceState(null, '', '/')
})

describe('Home', () => {
  it('renders the sections in the order of config/sections.ts: hero, the line, toolkit, terminus', () => {
    renderHome()
    expect(SECTIONS.map((s) => s.id)).toEqual(['top', 'journey', 'toolkit', 'terminus'])
    const found = SECTIONS.map((s) => document.getElementById(s.id))
    expect(found.every(Boolean)).toBe(true)
    for (let i = 1; i < found.length; i++) {
      expect(found[i - 1]!.compareDocumentPosition(found[i]!) & Node.DOCUMENT_POSITION_FOLLOWING, SECTIONS[i].id).toBeTruthy()
    }
  })

  it('has one main landmark with the hero, the line and the toolkit, and the terminus as the footer after it', () => {
    renderHome()
    const main = screen.getByRole('main')
    for (const id of ['top', 'journey', 'toolkit']) expect(main).toContainElement(document.getElementById(id))
    expect(main).not.toContainElement(document.getElementById('terminus'))
    expect(document.getElementById('terminus')?.tagName).toBe('FOOTER')
    expect(document.querySelectorAll('main')).toHaveLength(1)
  })

  it('has one h1 (the name) and one h2 per section, the terminus title from site.ts', () => {
    renderHome()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['My journey', 'My toolkit', site.terminus.headline])
  })

  it('names each section by its heading, which can take focus', () => {
    renderHome()
    for (const [id, name] of [['journey', 'My journey'], ['toolkit', 'My toolkit'], ['terminus', site.terminus.headline]]) {
      const section = document.getElementById(id) as HTMLElement
      const heading = within(section).getByRole('heading', { level: 2, name })
      expect(heading).toHaveAttribute('tabindex', '-1')
      expect(section).toHaveAttribute('aria-labelledby', heading.id)
    }
  })

  it('gives every section and the top bar the same page width, so their left edges line up', () => {
    renderHome()
    const boxes = [
      screen.getByRole('banner').firstElementChild,
      document.getElementById('top'),
      document.getElementById('journey'),
      document.getElementById('toolkit'),
      // The terminus spans the window (it sits behind the page); its content has the page width.
      document.getElementById('terminus')?.firstElementChild,
    ] as HTMLElement[]
    for (const box of boxes) {
      expect(box.className.split(' '), box.id || box.tagName).toEqual(expect.arrayContaining(PAGE.split(' ')))
      expect(box.className, box.id).not.toMatch(/max-w-\[(?!1200px)/)
    }
  })

  it('has no placeholders left', () => {
    renderHome()
    expect(screen.queryByText(/^Placeholder:/)).not.toBeInTheDocument()
  })
})

describe('the top bar', () => {
  it('starts with a skip link to the main content', async () => {
    renderHome()
    await userEvent.tab()
    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(document.activeElement).toBe(skip)
    expect(skip).toHaveAttribute('href', '#main-content')
    expect(document.getElementById('main-content')).toHaveAttribute('tabindex', '-1')
  })

  it('has the logo, the section links, the résumé and the theme toggle', () => {
    renderHome()
    const banner = screen.getByRole('banner')
    // The logo names the home link; the name beside it is decoration for the eye.
    const home = within(banner).getByRole('link', { name: 'Satyam Kumar Jha — home' })
    expect(home).toHaveAttribute('href', '/')
    expect(within(home).getByRole('img', { name: 'Satyam Kumar Jha — home' }).tagName.toLowerCase()).toBe('svg')
    expect(within(home).getByText('Satyam Kumar Jha')).toHaveAttribute('aria-hidden', 'true')
    expect(within(banner).queryByText('SKJ')).not.toBeInTheDocument()
    // Both "Main" navs are in the DOM; CSS shows one of them (jsdom applies no CSS).
    const nav = screen.getAllByRole('navigation', { name: 'Main', hidden: true })[0]
    const links = within(nav).getAllByRole('link')
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['My journey', '/#journey'],
      ['My toolkit', '/#toolkit'],
      ['Contact me', '/#terminus'],
      ['Résumé (opens in a new tab)', site.resumeUrl],
    ])
    expect(links[3]).toHaveAttribute('target', '_blank')
    expect(within(banner).getByRole('button', { name: /^Switch to (dark|light) theme$/ })).toBeInTheDocument()
  })

  it('folds the links into a menu on small screens: it opens, and Escape or a link closes it', async () => {
    renderHome()
    const user = userEvent.setup()
    const button = screen.getByRole('button', { name: 'Menu' })
    const menu = document.getElementById(button.getAttribute('aria-controls')!) as HTMLElement
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(menu).not.toBeVisible()

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveTextContent('Close')
    expect(menu).toBeVisible()
    expect(within(menu).getAllByRole('link')).toHaveLength(4)

    await user.keyboard('{Escape}')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(document.activeElement).toBe(button)

    await user.click(button)
    await user.click(within(menu).getByRole('link', { name: 'My toolkit' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('a section link scrolls to the section in place', async () => {
    renderHome()
    await userEvent.click(within(screen.getAllByRole('navigation', { name: 'Main', hidden: true })[0]).getByRole('link', { name: 'My toolkit' }))
    expect(scrollIntoView().mock.contexts).toContain(document.getElementById('toolkit'))
    expect(window.location.hash).toBe('#toolkit')
  })

  it('"My journey" glides the page to the journey, as the hero\'s buttons and its snap do', async () => {
    vi.mocked(window.scrollTo).mockClear()
    renderHome()
    await userEvent.click(within(screen.getAllByRole('navigation', { name: 'Main', hidden: true })[0]).getByRole('link', { name: 'My journey' }))
    expect(window.location.hash).toBe('#journey')
    expect(document.activeElement).toHaveTextContent('My journey')
    await waitFor(() => expect(vi.mocked(window.scrollTo)).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' })))
    expect(scrollIntoView().mock.contexts).not.toContain(document.getElementById('journey'))
  })
})

describe('deep links', () => {
  it('/#terminus goes to the end of the page, where the terminus is uncovered', () => {
    vi.mocked(window.scrollTo).mockClear()
    window.history.replaceState(null, '', '/#terminus')
    render(
      <MemoryRouter initialEntries={['/#terminus']}>
        <App />
      </MemoryRouter>,
    )
    expect(scrollIntoView().mock.contexts.filter((c) => (c as HTMLElement).id === 'terminus')).toHaveLength(0)
    expect(vi.mocked(window.scrollTo)).toHaveBeenCalledWith(0, Math.max(0, document.documentElement.scrollHeight - window.innerHeight))
  })

  it.each(['journey', 'toolkit'])('/#%s scrolls to that section once, when the page first shows', (id) => {
    window.history.replaceState(null, '', `/#${id}`)
    render(
      <MemoryRouter initialEntries={[`/#${id}`]}>
        <App />
      </MemoryRouter>,
    )
    const calls = scrollIntoView().mock.contexts.filter((c) => (c as HTMLElement).id === id)
    expect(calls).toHaveLength(1)
    expect(scrollIntoView()).toHaveBeenCalledWith()
  })

  it('an old link to /#line still lands on the renamed section, My journey', () => {
    render(
      <MemoryRouter initialEntries={['/#line']}>
        <App />
      </MemoryRouter>,
    )
    expect(scrollIntoView().mock.contexts).toContain(document.getElementById('journey'))
  })

  it('does not move focus on first load (only after a user action)', () => {
    render(
      <MemoryRouter initialEntries={['/#journey']}>
        <App />
      </MemoryRouter>,
    )
    expect(document.activeElement).toBe(document.body)
  })

  it('goes to the top without a hash', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )
    expect(vi.mocked(window.scrollTo)).toHaveBeenCalledWith(0, 0)
  })
})

describe('the footer reveal', () => {
  const setUp = ({ wide, height }: { wide: boolean; height: number }) => {
    const matchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: wide && query === REVEAL_MEDIA,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia
    const offset = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.id === 'terminus' ? height : 0
    })
    return () => {
      window.matchMedia = matchMedia
      offset.mockRestore()
    }
  }
  const reveal = () => document.querySelector('[data-reveal]')

  it('holds the terminus behind the page where it fits in the window, from tablets up', () => {
    const restore = setUp({ wide: true, height: window.innerHeight - 100 })
    try {
      renderHome()
      expect(reveal()).not.toBeNull()
      // The page above it, then the terminus: the document order (and the focus order) is unchanged.
      expect(reveal()!.children[0]).toHaveAttribute('data-page-body')
      expect(reveal()!.children[1]).toBe(document.getElementById('terminus'))
      expect(document.getElementById('terminus')).toHaveAttribute('data-terminus')
    } finally {
      restore()
    }
  })

  it('lets the terminus scroll normally when it is taller than the window', () => {
    const restore = setUp({ wide: true, height: window.innerHeight + 1 })
    try {
      renderHome()
      expect(reveal()).toBeNull()
    } finally {
      restore()
    }
  })

  it('lets the terminus scroll normally on phones', () => {
    const restore = setUp({ wide: false, height: 300 })
    try {
      renderHome()
      expect(reveal()).toBeNull()
    } finally {
      restore()
    }
  })

  it('does it in CSS: the terminus is sticky at the bottom, under the page, which has rounded corners and a shadow', () => {
    const css = readFileSync(resolve(__dirname, '../../index.css'), 'utf8')
    const block = css.slice(css.indexOf('The footer reveal'))
    expect(block).toMatch(/\[data-reveal\] > \[data-terminus\] \{\s*position: sticky;\s*bottom: 0;\s*z-index: 0;/)
    expect(block).toMatch(/\[data-reveal\] > \[data-page-body\] \{[^}]*z-index: 1;[^}]*border-radius: 0 0 24px 24px;[^}]*box-shadow:/)
  })
})
