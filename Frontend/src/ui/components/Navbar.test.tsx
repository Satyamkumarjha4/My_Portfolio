import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { MockIntersectionObserver } from '../../test/intersection'
import Navbar from './Navbar'

const scrollIntoView = () => vi.mocked(Element.prototype.scrollIntoView)

// The sections the tabs point at, in page order, and the end-of-page marker.
const Page = ({ path = '/' }: { path?: string }) => (
  <MemoryRouter initialEntries={[path]}>
    <Navbar />
    <main>
      {['top', 'projects', 'skills', 'about'].map((id) => (
        <section key={id} id={id}>
          <h2 id={`${id}-heading`} tabIndex={-1} data-section-heading>
            {id}
          </h2>
        </section>
      ))}
    </main>
    <footer id="contact">
      <h2 tabIndex={-1} data-section-heading>
        contact
      </h2>
      <div id="page-end" />
    </footer>
  </MemoryRouter>
)

const el = (id: string) => document.getElementById(id) as HTMLElement
const band = () => MockIntersectionObserver.live[0]
const tab = (name: string) => screen.getByRole('link', { name })
const current = () => screen.queryAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'location').map((a) => a.textContent)

beforeEach(() => {
  scrollIntoView().mockClear()
  window.history.replaceState({ key: 'k', idx: 0 }, '', '/')
})

describe('Navbar', () => {
  it('is a banner with a skip link, the logo, and one tab per section in page order', () => {
    render(<Page />)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content')
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    const nav = screen.getByRole('navigation', { name: 'Sections' })
    expect(within(nav).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Projects', '/#projects'],
      ['Skills', '/#skills'],
      ['About', '/#about'],
      ['Contact', '/#contact'],
    ])
  })

  it('has no hamburger button and no menu dialog: the tabs are always there', () => {
    render(<Page />)
    expect(screen.queryByRole('button', { name: /menu/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is always visible: fixed, with no hide-on-scroll state', () => {
    render(<Page />)
    const header = screen.getByRole('banner')
    expect(header.className).toContain('fixed')
    expect(header.className).toContain('h-[var(--header-h)]')
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
    expect(header).toBeVisible()
  })

  it('links the resume (a new tab) for desktop', () => {
    render(<Page />)
    const resume = screen.getByRole('link', { name: /Resume/ })
    expect(resume).toHaveAttribute('target', '_blank')
    expect(resume).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  describe('scroll-spy', () => {
    it('marks no tab current until a section is being read', () => {
      render(<Page />)
      expect(current()).toEqual([])
    })

    it('marks the section in the reading band as current, with aria-current="location"', () => {
      render(<Page />)
      act(() => band().trigger([[el('skills'), true]]))
      expect(current()).toEqual(['Skills'])
      expect(tab('Skills')).toHaveAttribute('aria-current', 'location')
      act(() => band().trigger([[el('skills'), false], [el('about'), true]]))
      expect(current()).toEqual(['About'])
    })

    it('shows Contact when the end of the page is reached, though the short footer never reaches the band', () => {
      render(<Page />)
      act(() => band().trigger([[el('about'), true]]))
      expect(current()).toEqual(['About'])
      act(() => MockIntersectionObserver.live[1].trigger([[el('page-end'), true]]))
      expect(current()).toEqual(['Contact'])
    })

    it('watches the four tab sections, in tab order', () => {
      render(<Page />)
      expect([...band().elements].map((e) => e.id)).toEqual(['projects', 'skills', 'about', 'contact'])
    })
  })

  describe('clicking a tab on the home page', () => {
    it('scrolls to the section smoothly, from its top', async () => {
      render(<Page />)
      await userEvent.click(tab('About'))
      expect(scrollIntoView()).toHaveBeenCalledTimes(1)
      expect(scrollIntoView()).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
      expect(scrollIntoView().mock.contexts[0]).toBe(el('about'))
    })

    it('puts #about in the URL without a new history entry, and moves focus to the section heading', async () => {
      const entries = window.history.length
      render(<Page />)
      await userEvent.click(tab('About'))
      expect(window.location.hash).toBe('#about')
      expect(window.history.length).toBe(entries)
      expect(window.history.state).toEqual({ key: 'k', idx: 0 })
      expect(document.activeElement).toBe(document.getElementById('about-heading'))
    })

    it('focuses the footer heading for Contact', async () => {
      render(<Page />)
      await userEvent.click(tab('Contact'))
      expect(scrollIntoView().mock.contexts[0]).toBe(el('contact'))
      expect(document.activeElement?.textContent).toBe('contact')
    })

    it('uses instant scrolling when the user prefers reduced motion', async () => {
      window.matchMedia = ((query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia
      render(<Page />)
      await userEvent.click(tab('Skills'))
      expect(scrollIntoView()).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
    })

    it('the logo scrolls back to the top and clears the hash', async () => {
      window.history.replaceState(window.history.state, '', '/#about')
      render(<Page />)
      await userEvent.click(screen.getByRole('link', { name: 'Home' }))
      expect(scrollIntoView().mock.contexts[0]).toBe(el('top'))
      expect(window.location.hash).toBe('')
    })

    it('does not hijack Ctrl-click (open in a new tab)', async () => {
      const user = userEvent.setup()
      render(<Page />)
      await user.keyboard('{Control>}')
      await user.click(tab('About'))
      await user.keyboard('{/Control}')
      expect(scrollIntoView()).not.toHaveBeenCalled()
    })
  })

  describe('on a project page', () => {
    it('keeps the tabs as plain links to /#section, watches nothing, and treats Projects as the context', () => {
      render(<Page path="/projects/binge-plus" />)
      const nav = screen.getByRole('navigation', { name: 'Sections' })
      expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/#projects', '/#skills', '/#about', '/#contact'])
      expect(MockIntersectionObserver.live).toHaveLength(0)
      expect(current()).toEqual([])
      expect(tab('Projects').className).toContain('text-white')
      expect(tab('Skills').className).not.toContain('font-medium')
    })

    it('does not scroll in place when a tab is clicked (the router goes home)', async () => {
      render(<Page path="/projects/binge-plus" />)
      await userEvent.click(tab('About'))
      expect(scrollIntoView()).not.toHaveBeenCalled()
    })
  })
})
