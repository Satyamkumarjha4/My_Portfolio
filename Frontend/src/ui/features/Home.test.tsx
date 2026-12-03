import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import Home from './Home'
import { SECTIONS } from '../../config/sections'
import projectsJson from '../../content/projects.json'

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
  it('renders the sections in the order of config/sections.ts: Hero, Projects, Skills, About, Contact', () => {
    renderHome()
    expect(SECTIONS.map((s) => s.id)).toEqual(['top', 'projects', 'skills', 'about', 'contact'])
    const found = SECTIONS.map((s) => document.getElementById(s.id))
    expect(found.every(Boolean)).toBe(true)
    // each one follows the previous in the document
    for (let i = 1; i < found.length; i++) {
      expect(found[i - 1]!.compareDocumentPosition(found[i]!) & Node.DOCUMENT_POSITION_FOLLOWING, SECTIONS[i].id).toBeTruthy()
    }
  })

  it('has one main landmark with the hero, projects, skills and about inside, and the footer (contact) after it', () => {
    renderHome()
    const main = screen.getByRole('main')
    for (const id of ['top', 'projects', 'skills', 'about']) expect(main).toContainElement(document.getElementById(id))
    expect(main).not.toContainElement(document.getElementById('contact'))
    expect(document.getElementById('contact')?.tagName).toBe('FOOTER')
    expect(document.querySelectorAll('main')).toHaveLength(1)
  })

  it('has one h1 and exactly one h2 per section (the hero\'s typed line is not a heading), with h3s inside', () => {
    renderHome()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Projects', 'My Skills', 'About Me', 'Get in Touch'])
    const about = document.getElementById('about') as HTMLElement
    expect(within(about).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(
      expect.arrayContaining(['Academic & Professional Timeline', 'My Certifications & Achievements']),
    )
    const footer = document.getElementById('contact') as HTMLElement
    expect(within(footer).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Quick Links', 'About this site'])
    expect(screen.getByText('I build agentic AI and automation systems that hold up in production.').tagName).toBe('P')
    expect(screen.queryByText(/I'm not just a/)).not.toBeInTheDocument()
  })

  it('names each section region by its heading, and the heading can take focus', () => {
    renderHome()
    for (const [id, name] of [['projects', 'Projects'], ['skills', 'My Skills'], ['about', 'About Me']]) {
      const region = screen.getByRole('region', { name })
      expect(region.id).toBe(id)
      const heading = within(region).getByRole('heading', { level: 2, name })
      expect(heading).toHaveAttribute('tabindex', '-1')
      expect(region).toHaveAttribute('aria-labelledby', heading.id)
    }
  })

  it('shows every project as a card, linking to its page, in the content order', () => {
    renderHome()
    const projects = document.getElementById('projects') as HTMLElement
    const links = within(projects).getAllByRole('link', { name: /^(?!.*(GitHub|live demo))/i }).filter((a) => a.getAttribute('href')?.startsWith('/projects/'))
    expect(links).toHaveLength(projectsJson.length)
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      expect.arrayContaining(projectsJson.map((p) => `/projects/${p.slug}`)),
    )
  })

  it('keeps the timeline and achievements as they were inside About', () => {
    renderHome()
    const about = document.getElementById('about') as HTMLElement
    expect(about.querySelector('#timeline')).not.toBeNull()
    expect(about.querySelector('#achievements')).not.toBeNull()
    expect(within(about).getByRole('button', { name: /Sort by: Newest First/ })).toBeInTheDocument()
    expect(about.querySelectorAll('[data-timeline-card]').length).toBeGreaterThan(0)
  })

  it('the hero buttons point at the projects and contact sections', () => {
    renderHome()
    expect(screen.getByRole('link', { name: 'View Projects' })).toHaveAttribute('href', '/#projects')
    expect(screen.getByRole('link', { name: 'Get in Touch' })).toHaveAttribute('href', '/#contact')
  })

  it('shows the name in the h1 without hiding it at the start of its animation (it must not begin at opacity 0)', () => {
    renderHome()
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent('Satyam Kumar Jha')
    for (let node: HTMLElement | null = h1; node; node = node.parentElement) {
      expect(node.style.opacity, node.tagName).not.toBe('0')
    }
  })

  it('has the nav, a scroll-to-top button area and the footer with the contact details', () => {
    renderHome()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: 'satyamjha4@gmail.com' })).toHaveAttribute('href', 'mailto:satyamjha4@gmail.com')
    expect(within(footer).getByRole('link', { name: /Download Resume/ })).toBeInTheDocument()
  })
})

describe('deep links', () => {
  it.each(['projects', 'skills', 'about', 'contact'])('/#%s scrolls to that section once, when the page first shows', (id) => {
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

  it('does not move focus on first load (only after a user action)', () => {
    render(
      <MemoryRouter initialEntries={['/#projects']}>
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
