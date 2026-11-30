import { describe, expect, it } from 'vitest'
import { absoluteUrl, findRouteMeta, notFoundMeta, projectMeta, projectTitle, routeMeta, TITLE_MAX } from './meta'
import pages from '../config/pages.json'
import projectsJson from './projects.json'
import type { Project } from './schema'

const projects = projectsJson as unknown as Project[]
const base = { slug: 'x-project', title: 'X', description: 'Description text', imageUrl: '/project_images/x.png' }

describe('projectTitle', () => {
  it('appends the site name', () => {
    expect(projectTitle('Movie Buddy – Recommendation Engine')).toBe('Movie Buddy – Recommendation Engine | Satyam Kumar Jha')
  })
  it('cuts a long project title at a word', () => {
    const out = projectTitle('word '.repeat(30))
    const [before] = out.split(' | ')
    expect(before.length).toBeLessThanOrEqual(TITLE_MAX)
    expect(before.endsWith('…')).toBe(true)
    expect(out.endsWith(' | Satyam Kumar Jha')).toBe(true)
  })
})

describe('projectMeta', () => {
  it('uses the summary for the description, and the cover for the share image', () => {
    const meta = projectMeta({ ...base, summary: 'Short summary', imageAlt: 'A screenshot' })
    expect(meta).toEqual({
      path: '/projects/x-project',
      title: 'X | Satyam Kumar Jha',
      description: 'Short summary',
      image: '/project_images/x.png',
      imageAlt: 'A screenshot',
    })
  })
  it('falls back to the description cut at 160 characters, and the title as the alt text', () => {
    const meta = projectMeta({ ...base, description: 'word '.repeat(100) })
    expect(meta.description.length).toBeLessThanOrEqual(160)
    expect(meta.description.endsWith('…')).toBe(true)
    expect(meta.imageAlt).toBe('X')
    expect(projectMeta({ ...base, imageAlt: '  ' }).imageAlt).toBe('X')
  })
  it('has a real title, description and image for every project in the content', () => {
    for (const p of projects) {
      const m = projectMeta(p)
      expect(m.path).toBe(`/projects/${p.slug}`)
      expect(m.title).toMatch(/ \| Satyam Kumar Jha$/)
      expect(m.description.length).toBeGreaterThan(20)
      expect(m.description.length).toBeLessThanOrEqual(160)
      expect(m.image).toBe(p.imageUrl)
    }
  })
})

describe('routeMeta', () => {
  it('lists only the home page and one route per project (the old pages are gone)', () => {
    expect(pages.map((p) => p.path)).toEqual(['/'])
    const routes = routeMeta(pages, projects)
    expect(routes).toHaveLength(pages.length + projects.length)
    expect(routes.slice(0, pages.length).map((r) => r.path)).toEqual(pages.map((p) => p.path))
    expect(new Set(routes.map((r) => r.path)).size).toBe(routes.length)
    expect(routes.filter((r) => r.path.startsWith('/projects/'))).toHaveLength(projects.length)
  })
  it('only project routes carry their own share image', () => {
    for (const r of routeMeta(pages, projects)) expect(Boolean(r.image)).toBe(r.path.startsWith('/projects/'))
  })
  it('finds a route by path', () => {
    expect(findRouteMeta('/projects/movie-buddy', pages, projects)?.title).toContain('Movie Buddy')
    expect(findRouteMeta('/nope', pages, projects)).toBeUndefined()
    expect(findRouteMeta('/', pages, projects)?.title).toBe('Satyam Kumar Jha - Full-Stack & AI/ML Developer')
    for (const gone of ['/about', '/projects', '/info']) expect(findRouteMeta(gone, pages, projects), gone).toBeUndefined()
  })
})

describe('absoluteUrl / notFoundMeta', () => {
  it('prefixes /paths with the site URL and keeps absolute URLs', () => {
    expect(absoluteUrl('https://e.dev', '/a.png')).toBe('https://e.dev/a.png')
    expect(absoluteUrl('https://e.dev', 'https://cdn.x/a.png')).toBe('https://cdn.x/a.png')
  })
  it('has a title that says the page was not found', () => {
    expect(notFoundMeta.title).toMatch(/^Page not found/)
  })
})
