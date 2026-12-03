import { describe, expect, it } from 'vitest'
import { entryPath, placeholderMeta, placeholderRoutes, PLACEHOLDER_TEXT } from './routes'
import { buildLine } from './line'
import type { Achievement, Project, TimelineItem, Work } from './schema'
import projectsJson from './projects.json'
import workJson from './work.json'
import timelineJson from './timeline.json'
import achievementsJson from './achievements.json'
import { site } from '../config/site'

const real = {
  projects: projectsJson as unknown as Project[],
  work: workJson as unknown as Work[],
  timeline: timelineJson as unknown as TimelineItem[],
  achievements: achievementsJson as unknown as Achievement[],
  site,
}

describe('where the entries of the line open', () => {
  it.each([
    ['project', 'socra', '/projects/socra'],
    ['work', 'astro', '/work/astro'],
    ['timeline', 'cbs8', '/file/cbs8'],
    ['achievement', 'pyds', '/file/pyds'],
    ['now', 'now', '/file/now'],
  ] as const)('a %s entry opens %s at %s', (source, ref, path) => {
    expect(entryPath({ source, ref })).toBe(path)
  })

  it('has a page for every company, case file, timeline entry, certificate and Now, with unique paths', () => {
    const routes = placeholderRoutes(real)
    const paths = routes.map((r) => r.path)
    expect(new Set(paths).size).toBe(paths.length)
    for (const w of real.work) {
      expect(paths).toContain(`/work/${w.slug}`)
      for (const c of w.caseFiles) expect(paths).toContain(`/work/${w.slug}/${c.slug}`)
    }
    // A job of the timeline that work.json has is the company page, not a /file page.
    expect(paths).not.toContain('/file/astro')
    expect(paths).toContain('/file/ion')
    expect(paths).toContain('/file/now')
  })

  it('has a page for every link of the line', () => {
    const pages = new Set([...placeholderRoutes(real).map((r) => r.path), ...real.projects.map((p) => `/projects/${p.slug}`)])
    const line = buildLine(real, { now: '2026-12', detail: 'everything' })
    for (const row of line.rows) if ('card' in row) expect(pages.has(entryPath(row.card)), entryPath(row.card)).toBe(true)
  })

  it('keeps placeholder pages out of search results', () => {
    expect(placeholderMeta({ path: '/file/x', title: 'X' })).toEqual({
      path: '/file/x',
      title: 'X | Satyam Kumar Jha',
      description: PLACEHOLDER_TEXT,
      noindex: true,
    })
  })
})
