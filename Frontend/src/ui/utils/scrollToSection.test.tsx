import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SectionLink from '../components/SectionLink'
import { scrollToSection } from './scrollToSection'

const scrollTo = () => vi.mocked(window.scrollTo)

const reduced = (on: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: on && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  scrollTo().mockClear()
  // Less motion by default: the page jumps, so the tests see where it goes.
  reduced(true)
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const top = this.id === 'projects' ? 1200 : this.id === 'plain' ? 2000 : 0
    return { top, left: 0, right: 0, bottom: top, width: 0, height: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect
  })
  document.body.innerHTML = `
    <section id="projects"><h2 id="projects-heading" tabindex="-1" data-section-heading>Projects</h2><h2>Other</h2></section>
    <section id="top"><h1 tabindex="-1" data-section-heading>Hi</h1></section>
    <section id="plain"><h2 tabindex="-1">Plain heading</h2></section>`
  window.history.replaceState({ key: 'abc', idx: 3 }, '', '/')
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('scrollToSection', () => {
  it('goes to the section top, under the sticky top bar, and says it did', () => {
    document.documentElement.style.setProperty('--topbar-h', '64px')
    expect(scrollToSection('projects')).toBe(true)
    expect(scrollTo()).toHaveBeenLastCalledWith({ top: 1200 - 64, behavior: 'instant' })
    document.documentElement.style.removeProperty('--topbar-h')
  })

  it('goes to the very top for the hero, and to the very end for the terminus', () => {
    document.body.insertAdjacentHTML('beforeend', '<footer id="terminus"><h2 tabindex="-1">End</h2></footer>')
    scrollToSection('top')
    expect(scrollTo()).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' })
    scrollToSection('terminus')
    expect(scrollTo()).toHaveBeenLastCalledWith({ top: 5000 - 800, behavior: 'instant' })
  })

  it('glides there (frame by frame) when motion is welcome', () => {
    reduced(false)
    const frames: FrameRequestCallback[] = []
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb))
    scrollToSection('projects')
    expect(scrollTo()).not.toHaveBeenCalled()
    let now = performance.now()
    while (frames.length) {
      now += 100
      frames.shift()!(now)
    }
    expect(scrollTo().mock.calls.length).toBeGreaterThan(3)
    expect(scrollTo()).toHaveBeenLastCalledWith({ top: 1200, behavior: 'instant' })
    raf.mockRestore()
  })

  it('puts #id in the URL without adding a history entry, and keeps the router state', () => {
    const before = window.history.length
    scrollToSection('projects')
    expect(window.location.hash).toBe('#projects')
    expect(window.history.length).toBe(before)
    expect(window.history.state).toEqual({ key: 'abc', idx: 3 })
  })

  it('leaves the URL without a hash when going to the top', () => {
    window.history.replaceState(window.history.state, '', '/#about')
    scrollToSection('top')
    expect(window.location.hash).toBe('')
    expect(window.location.pathname).toBe('/')
  })

  it('focuses the marked heading, else the first h1/h2, without scrolling', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    scrollToSection('projects')
    expect(document.activeElement?.id).toBe('projects-heading')
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
    scrollToSection('plain')
    expect(document.activeElement?.textContent).toBe('Plain heading')
    scrollToSection('top')
    expect(document.activeElement?.tagName).toBe('H1')
    focus.mockRestore()
  })

  it('returns false and does nothing for an id that is not on the page', () => {
    expect(scrollToSection('nope')).toBe(false)
    expect(scrollTo()).not.toHaveBeenCalled()
    expect(window.location.hash).toBe('')
  })
})

describe('SectionLink', () => {
  const renderLink = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <SectionLink id="projects">Projects</SectionLink>
      </MemoryRouter>,
    )

  it('links to /#id', () => {
    renderLink('/')
    expect(screen.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/#projects')
  })

  it('scrolls in place on the home page', async () => {
    renderLink('/')
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(scrollTo()).toHaveBeenCalledTimes(1)
    expect(window.location.hash).toBe('#projects')
  })

  it('is a normal link on other pages (the router takes it to /#projects)', async () => {
    renderLink('/projects/binge-plus')
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(scrollTo()).not.toHaveBeenCalled()
  })

  it('leaves Ctrl/Cmd/Shift clicks to the browser', async () => {
    const user = userEvent.setup()
    renderLink('/')
    for (const key of ['Control', 'Meta', 'Shift']) {
      await user.keyboard(`{${key}>}`)
      await user.click(screen.getByRole('link', { name: 'Projects' }))
      await user.keyboard(`{/${key}}`)
    }
    expect(scrollTo()).not.toHaveBeenCalled()
  })

  it('falls back to a normal navigation when the section is not on the page', async () => {
    document.getElementById('projects')?.remove()
    renderLink('/')
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(scrollTo()).not.toHaveBeenCalled()
    expect(window.location.hash).toBe('')
  })

  it('runs the onClick it is given first, and respects preventDefault', async () => {
    const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault())
    render(
      <MemoryRouter>
        <SectionLink id="projects" onClick={onClick}>
          Projects
        </SectionLink>
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(onClick).toHaveBeenCalled()
    expect(scrollTo()).not.toHaveBeenCalled()
  })
})
