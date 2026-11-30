import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SectionLink from '../components/SectionLink'
import { scrollToSection } from './scrollToSection'

const scrollIntoView = () => vi.mocked(Element.prototype.scrollIntoView)

const reduced = (on: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: on && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  scrollIntoView().mockClear()
  reduced(false)
  document.body.innerHTML = `
    <section id="projects"><h2 id="projects-heading" tabindex="-1" data-section-heading>Projects</h2><h2>Other</h2></section>
    <section id="top"><h1 tabindex="-1" data-section-heading>Hi</h1></section>
    <section id="plain"><h2 tabindex="-1">Plain heading</h2></section>`
  window.history.replaceState({ key: 'abc', idx: 3 }, '', '/')
})
afterEach(() => {
  document.body.innerHTML = ''
})

describe('scrollToSection', () => {
  it('scrolls smoothly to the section top and says it did', () => {
    expect(scrollToSection('projects')).toBe(true)
    expect(scrollIntoView()).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    expect(scrollIntoView().mock.contexts[0]).toBe(document.getElementById('projects'))
  })

  it('jumps instantly when the user asked for less motion', () => {
    reduced(true)
    scrollToSection('projects')
    expect(scrollIntoView()).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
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
    expect(scrollIntoView()).not.toHaveBeenCalled()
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
    expect(scrollIntoView()).toHaveBeenCalledTimes(1)
    expect(window.location.hash).toBe('#projects')
  })

  it('is a normal link on other pages (the router takes it to /#projects)', async () => {
    renderLink('/projects/binge-plus')
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(scrollIntoView()).not.toHaveBeenCalled()
  })

  it('leaves Ctrl/Cmd/Shift clicks to the browser', async () => {
    const user = userEvent.setup()
    renderLink('/')
    for (const key of ['Control', 'Meta', 'Shift']) {
      await user.keyboard(`{${key}>}`)
      await user.click(screen.getByRole('link', { name: 'Projects' }))
      await user.keyboard(`{/${key}}`)
    }
    expect(scrollIntoView()).not.toHaveBeenCalled()
  })

  it('falls back to a normal navigation when the section is not on the page', async () => {
    document.getElementById('projects')?.remove()
    renderLink('/')
    await userEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(scrollIntoView()).not.toHaveBeenCalled()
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
    expect(scrollIntoView()).not.toHaveBeenCalled()
  })
})
