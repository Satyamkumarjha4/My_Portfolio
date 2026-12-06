import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import Home from './Home'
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
      // The terminus spans the window (it waits behind the page); its content has the page width.
      document.getElementById('terminus')?.firstElementChild,
    ] as HTMLElement[]
    for (const box of boxes) {
      expect(box.className.split(' '), box.id || box.tagName).toEqual(expect.arrayContaining(PAGE.split(' ')))
      expect(box.className, box.id).not.toMatch(/max-w-\[(?!1200px)/)
    }
  })

  it('puts the page over the terminus, which waits behind it: main, then the footer, in one reveal box', () => {
    renderHome()
    const reveal = document.querySelector('[data-reveal]') as HTMLElement
    const main = screen.getByRole('main')
    const footer = document.getElementById('terminus') as HTMLElement
    expect(main.parentElement).toBe(reveal)
    expect(footer.parentElement).toBe(reveal)
    // The focus order stays the page's order: the footer comes after main.
    expect(main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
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
    const button = screen.getByRole('button', { name: 'Open menu' })
    const menu = document.getElementById(button.getAttribute('aria-controls')!) as HTMLElement
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(menu).not.toBeVisible()
    // An icon only: three lines, no words.
    expect(button).toHaveTextContent('')
    expect(button.querySelectorAll('svg path')).toHaveLength(3)

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAccessibleName('Close menu')
    expect(button).toHaveAttribute('data-open')
    // Focus goes into the menu.
    expect(document.activeElement).toBe(within(menu).getAllByRole('link')[0])
    expect(menu).toBeVisible()
    expect(within(menu).getAllByRole('link')).toHaveLength(4)

    await user.keyboard('{Escape}')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveAccessibleName('Open menu')
    expect(document.activeElement).toBe(button)

    await user.click(button)
    await user.click(within(menu).getByRole('link', { name: 'My toolkit' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('a menu link closes the menu (and frees the page) before it measures where to go', async () => {
    renderHome()
    const user = userEvent.setup()
    const button = screen.getByRole('button', { name: 'Open menu' })
    const menu = document.getElementById(button.getAttribute('aria-controls')!) as HTMLElement
    await user.click(button)
    const toolkit = document.getElementById('toolkit')!
    let hiddenWhenMeasured: boolean | null = null
    vi.spyOn(toolkit, 'getBoundingClientRect').mockImplementation(() => {
      hiddenWhenMeasured ??= menu.hidden && !document.documentElement.hasAttribute('data-scroll-locked')
      return DOMRect.fromRect({ x: 0, y: 900, width: 100, height: 100 })
    })
    await user.click(within(menu).getByRole('link', { name: 'My toolkit' }))
    expect(hiddenWhenMeasured).toBe(true)
  })

  it('sticks to the top of the window on the home page', () => {
    renderHome()
    expect(screen.getByRole('banner').className).toMatch(/(^| )sticky( |$)/)
    expect(screen.getByRole('banner')).toHaveAttribute('data-topbar')
  })

  it('a section link glides to the section in place (a jump for less motion)', async () => {
    const matchMedia = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia
    vi.mocked(window.scrollTo).mockClear()
    renderHome()
    await userEvent.click(within(screen.getAllByRole('navigation', { name: 'Main', hidden: true })[0]).getByRole('link', { name: 'My journey' }))
    expect(window.scrollTo).toHaveBeenCalledWith({ top: expect.any(Number), behavior: 'instant' })
    expect(window.location.hash).toBe('#journey')
    window.matchMedia = matchMedia
  })
})

describe('deep links', () => {
  it.each(['journey', 'toolkit', 'terminus'])('/#%s scrolls to that section once, when the page first shows', (id) => {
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
