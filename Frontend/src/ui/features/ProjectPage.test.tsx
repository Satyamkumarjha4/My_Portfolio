import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import projectsJson from '../../content/projects.json'
import { sortProjects } from '../../content/sort'
import type { Project } from '../../content/schema'
import { loadProjectPages } from '../../test/lazyPages'

// The real covers are WebP, which share cards do not use, so one project gets a PNG cover here.
vi.mock('../../content/projects.json', async (importOriginal) => {
  const real = (await importOriginal<{ default: Project[] }>()).default
  return { default: real.map((p) => (p.slug === 'movie' ? { ...p, imageUrl: '/project_images/cover.png', imageAlt: undefined } : p)) }
})

const projects = sortProjects(projectsJson as unknown as Project[])

// The tags index.html carries, which the page is expected to keep up to date.
const withCover = projects.find((p) => p.slug === 'movie')!
const webpCover = projects.find((p) => p.slug === 'med')!
const resetHead = () => {
  document.head.innerHTML = `
    <title>Satyam Kumar Jha - GenAI, multi-agent systems &amp; automation</title>
    <meta name="description" content="home" />
    <link rel="canonical" href="https://x.dev/" />
    <meta property="og:title" content="home" />
    <meta property="og:description" content="home" />
    <meta property="og:url" content="https://x.dev/" />
    <meta property="og:image" content="https://x.dev/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="home alt" />
    <meta name="twitter:title" content="home" />
    <meta name="twitter:description" content="home" />
    <meta name="twitter:image" content="https://x.dev/og-image.png" />`
}
const content = (selector: string) => document.head.querySelector(selector)?.getAttribute('content')

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

beforeAll(loadProjectPages)
beforeEach(resetHead)

describe('/projects/:slug', () => {
  it.each(projects.map((p) => [p.slug, p] as const))('renders %s', (_slug, project) => {
    renderAt(`/projects/${project.slug}`)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(project.title)
    expect(document.querySelectorAll('h1')).toHaveLength(1)
    expect(document.querySelectorAll('main')).toHaveLength(1)
    expect(document.getElementById('main-content')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Overview' })).toBeInTheDocument()
  })

  it('sets the title, description, canonical and share image for the project', () => {
    const project = withCover
    renderAt(`/projects/${project.slug}`)
    expect(document.title).toBe(`${project.title} | Satyam Kumar Jha`)
    expect(content('meta[name="description"]')).toBeTruthy()
    expect(content('meta[name="description"]')?.length).toBeLessThanOrEqual(160)
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(new RegExp(`/projects/${project.slug}$`))
    expect(content('meta[property="og:title"]')).toBe(document.title)
    expect(content('meta[property="og:image"]')).toMatch(new RegExp(`${project.imageUrl}$`))
    expect(content('meta[name="twitter:image"]')).toMatch(new RegExp(`${project.imageUrl}$`))
    expect(content('meta[property="og:image:alt"]')).toBe(project.title)
  })

  it('keeps the default share card for a project whose cover is a WebP', () => {
    renderAt(`/projects/${webpCover.slug}`)
    expect(content('meta[property="og:image"]')).toMatch(/\/og-image\.png$/)
    expect(content('meta[property="og:image:width"]')).toBe('1200')
  })

  it('drops the 1200x630 size tags for a project image, and brings them back for the default card', () => {
    const view = renderAt(`/projects/${withCover.slug}`)
    expect(document.head.querySelector('meta[property="og:image:width"]')).toBeNull()
    expect(document.head.querySelector('meta[property="og:image:height"]')).toBeNull()
    view.unmount()
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    expect(content('meta[property="og:image:width"]')).toBe('1200')
    expect(content('meta[property="og:image:height"]')).toBe('630')
    expect(content('meta[property="og:image"]')).toMatch(/\/og-image\.png$/)
    expect(content('meta[property="og:image:alt"]')).toBe('Satyam Kumar Jha - Software Developer · GenAI, multi-agent systems & automation')
  })

  it('links to the neighbouring projects, with none before the first or after the last', () => {
    renderAt(`/projects/${projects[0].slug}`)
    let pager = screen.getByRole('navigation', { name: 'More projects' })
    expect(within(pager).queryByText('Previous project')).not.toBeInTheDocument()
    expect(within(pager).getByRole('link', { name: new RegExp(projects[1].title.replace(/[+.]/g, '\\$&')) })).toHaveAttribute('href', `/projects/${projects[1].slug}`)
    document.body.innerHTML = ''
    renderAt(`/projects/${projects[projects.length - 1].slug}`)
    pager = screen.getByRole('navigation', { name: 'More projects' })
    expect(within(pager).queryByText('Next project')).not.toBeInTheDocument()
  })

  it('shows the not-found page for an unknown slug, with a page title that says so', () => {
    renderAt('/projects/unknown')
    expect(screen.getByRole('heading', { level: 1, name: '404' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back home' })).toHaveAttribute('href', '/')
    expect(document.title).toBe('Page not found | Satyam Kumar Jha')
    expect(screen.queryByRole('navigation', { name: 'More projects' })).not.toBeInTheDocument()
  })

  it('still shows the not-found page for other unknown paths', () => {
    renderAt('/nope')
    expect(screen.getByRole('heading', { level: 1, name: '404' })).toBeInTheDocument()
  })

  it('does not match /projects/ without a slug: that is still the list page', () => {
    renderAt('/projects')
    expect(screen.queryByRole('heading', { level: 1, name: '404' })).not.toBeInTheDocument()
  })
})

describe('structured data in the SPA', () => {
  const ld = () => document.getElementById('route-jsonld')

  it('a project page sets its SoftwareSourceCode JSON-LD in <head>, once', () => {
    const project = webpCover
    renderAt(`/projects/${project.slug}`)
    expect(document.querySelectorAll('#route-jsonld')).toHaveLength(1)
    expect(ld()?.getAttribute('type')).toBe('application/ld+json')
    expect(ld()?.parentElement).toBe(document.head)
    const data = JSON.parse(ld()?.textContent ?? '')
    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: project.title,
      codeRepository: project.githubUrl,
      author: { '@type': 'Person', name: 'Satyam Kumar Jha' },
    })
    expect(data.url).toMatch(new RegExp(`/projects/${project.slug}$`))
    expect(data.description.length).toBeLessThanOrEqual(160)
  })

  it('follows the page: another project replaces it, the home page removes it', () => {
    const view = renderAt(`/projects/${webpCover.slug}`)
    expect(JSON.parse(ld()?.textContent ?? '').name).toBe(webpCover.title)
    view.unmount()
    renderAt(`/projects/${withCover.slug}`)
    expect(document.querySelectorAll('#route-jsonld')).toHaveLength(1)
    expect(JSON.parse(ld()?.textContent ?? '').name).toBe(withCover.title)
    document.body.innerHTML = ''
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    expect(ld()).toBeNull()
  })

  it('a project without a repository has none', () => {
    renderAt('/projects/socra')
    expect(ld()).toBeNull()
  })

  it('the not-found page has none', () => {
    renderAt(`/projects/${webpCover.slug}`)
    document.body.innerHTML = ''
    renderAt('/projects/unknown')
    expect(ld()).toBeNull()
  })

  it('takes over the element the static HTML already has instead of adding a second one', () => {
    const existing = document.createElement('script')
    existing.id = 'route-jsonld'
    existing.type = 'application/ld+json'
    existing.textContent = '{"stale":true}'
    document.head.appendChild(existing)
    renderAt(`/projects/${webpCover.slug}`)
    expect(document.querySelectorAll('#route-jsonld')).toHaveLength(1)
    expect(document.getElementById('route-jsonld')).toBe(existing)
    expect(JSON.parse(existing.textContent ?? '')['@type']).toBe('SoftwareSourceCode')
  })

  it('text in a project cannot break out of the script element (it is set as text, never parsed as HTML)', () => {
    renderAt(`/projects/${webpCover.slug}`)
    expect(ld()?.children).toHaveLength(0)
    expect(ld()?.textContent).not.toContain('<')
  })
})

describe('removed pages (dev parity with the vercel.json redirects)', () => {
  it.each([
    ['/about', 'line'],
    ['/projects', 'line'],
    ['/contact', 'terminus'],
  ])('%s lands on the home page at #%s', (from, id) => {
    renderAt(from)
    expect(screen.getByRole('heading', { level: 1, name: /Satyam Kumar Jha/ })).toBeInTheDocument()
    expect(document.getElementById(id)).not.toBeNull()
    expect(screen.queryByRole('heading', { level: 1, name: '404' })).not.toBeInTheDocument()
  })

  it.each(['/info', '/status'])('%s lands on the home page', (from) => {
    renderAt(from)
    expect(screen.getByRole('heading', { level: 1, name: /Satyam Kumar Jha/ })).toBeInTheDocument()
  })
})
