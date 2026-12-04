import { describe, expect, it } from 'vitest'
import { PLACEHOLDER_IMAGE, absoluteUrl, findRouteMeta, notFoundMeta, projectMeta, projectTitle, routeJsonLd, routeMeta, serializeJsonLd, shareImageOf, TITLE_MAX } from './meta'
import pages from '../config/pages.json'
import projectsJson from './projects.json'
import type { Project } from './schema'

const projects = projectsJson as unknown as Project[]
const base = { slug: 'x-project', title: 'X', description: 'Description text', imageUrl: '/project_images/x.png', githubUrl: 'https://github.com/o/x' }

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
      name: 'X',
      codeRepository: 'https://github.com/o/x',
    })
  })
  it('falls back to the description cut at 160 characters, and the title as the alt text', () => {
    const meta = projectMeta({ ...base, description: 'word '.repeat(100) })
    expect(meta.description.length).toBeLessThanOrEqual(160)
    expect(meta.description.endsWith('…')).toBe(true)
    expect(meta.imageAlt).toBe('X')
    expect(projectMeta({ ...base, imageAlt: '  ' }).imageAlt).toBe('X')
  })
  it('has a real title and description for every project, and its cover unless that is the placeholder', () => {
    for (const p of projects) {
      const m = projectMeta(p)
      expect(m.path).toBe(`/projects/${p.slug}`)
      expect(m.title).toMatch(/ \| Satyam Kumar Jha$/)
      expect(m.description.length).toBeGreaterThan(20)
      expect(m.description.length).toBeLessThanOrEqual(160)
      expect(m.image).toBe(shareImageOf(p.imageUrl))
    }
  })
})

describe('shareImageOf', () => {
  it('keeps a PNG or JPEG, and drops what share cards cannot show', () => {
    for (const keep of ['/a.png', '/a.jpg', 'https://cdn.example/a.jpeg?w=1', 'https://cdn.example/image']) expect(shareImageOf(keep), keep).toBe(keep)
    for (const drop of [PLACEHOLDER_IMAGE, '/project_images/car/1.webp', 'https://cdn.example/a.WEBP?w=1']) expect(shareImageOf(drop), drop).toBeUndefined()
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
    for (const r of routeMeta(pages, projects)) expect(Boolean(r.image), r.path).toBe(projects.some((p) => r.path === `/projects/${p.slug}` && shareImageOf(p.imageUrl) !== undefined))
  })
  it('finds a route by path', () => {
    expect(findRouteMeta('/projects/movie', pages, projects)?.title).toContain('Movie Buddy')
    expect(findRouteMeta('/nope', pages, projects)).toBeUndefined()
    expect(findRouteMeta('/', pages, projects)?.title).toBe('Satyam Kumar Jha - Software Developer · GenAI, multi-agent systems & automation')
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

describe('routeJsonLd (SoftwareSourceCode or CreativeWork for a project page)', () => {
  const site = 'https://example.dev'

  it('names the software, describes it with summaryOf, links the code and the page, and has a Person as author', () => {
    const ld = routeJsonLd(projectMeta({ ...base, title: 'Movie Buddy', summary: 'The pitch.' }), site)
    expect(ld).toEqual({
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: 'Movie Buddy', // the project's name, not the page title with the site name
      description: 'The pitch.',
      codeRepository: 'https://github.com/o/x',
      url: 'https://example.dev/projects/x-project',
      author: { '@type': 'Person', name: 'Satyam Kumar Jha', url: 'https://example.dev/' },
    })
  })

  it('uses the description cut at 160 characters when there is no summary', () => {
    const ld = routeJsonLd(projectMeta({ ...base, description: 'word '.repeat(100) }), site)
    expect((ld?.description as string).length).toBeLessThanOrEqual(160)
    expect(ld?.description).toBe(projectMeta({ ...base, description: 'word '.repeat(100) }).description)
  })

  it('is null for the home page, other pages and the not-found page', () => {
    for (const meta of [...pages, notFoundMeta]) expect(routeJsonLd(meta, site), meta.path).toBeNull()
  })

  it('describes a project without a public repository as a CreativeWork, with no code link', () => {
    const closed = projects.filter((p) => !p.githubUrl)
    expect(closed.map((p) => p.slug).sort()).toEqual(['contact', 'lab', 'socra'])
    for (const p of closed) {
      const ld = routeJsonLd(projectMeta(p), site)
      expect(ld, p.slug).toEqual({
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: p.title,
        description: projectMeta(p).description,
        url: `https://example.dev/projects/${p.slug}`,
        author: { '@type': 'Person', name: 'Satyam Kumar Jha', url: 'https://example.dev/' },
      })
    }
  })

  it('has the right shape for every real project with a repository: only strings, an absolute https url, a Person', () => {
    for (const p of projects.filter((x) => x.githubUrl)) {
      const ld = routeJsonLd(projectMeta(p), site) as unknown as { [key: string]: unknown; name: string; description: string; codeRepository: string; url: string; author: unknown }
      expect(Object.keys(ld).sort()).toEqual(['@context', '@type', 'author', 'codeRepository', 'description', 'name', 'url'])
      expect(ld['@context']).toBe('https://schema.org')
      expect(ld['@type']).toBe('SoftwareSourceCode')
      for (const key of ['name', 'description', 'codeRepository', 'url']) expect(typeof ld[key], key).toBe('string')
      expect(ld.name).toBe(p.title)
      expect(ld.description.length).toBeGreaterThan(10)
      expect(ld.description.length).toBeLessThanOrEqual(160)
      expect(ld.codeRepository).toBe(p.githubUrl)
      expect(new URL(ld.url).href).toBe(`https://example.dev/projects/${p.slug}`)
      expect(ld.author).toEqual({ '@type': 'Person', name: 'Satyam Kumar Jha', url: 'https://example.dev/' })
      expect(JSON.parse(serializeJsonLd(ld))).toEqual(ld) // survives the trip through the script tag
    }
  })
})

describe('serializeJsonLd', () => {
  it('can never end the script tag, whatever the text says', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script><!--', x: '<img onerror=alert(1)>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script><!--')
  })
  it('escapes the line and paragraph separators', () => {
    const out = serializeJsonLd({ a: 'x\u2028y\u2029z' })
    expect(out).not.toMatch(/[\u2028\u2029]/)
    expect(JSON.parse(out).a).toBe('x\u2028y\u2029z')
  })
  it('is plain JSON otherwise', () => {
    expect(serializeJsonLd({ a: 1, b: ['x'] })).toBe('{"a":1,"b":["x"]}')
  })
})
