import { describe, expect, it } from 'vitest'
import { buildFiles, findFile, nextFile, projectDoc, sheetOf, SHEETS, type FileDoc, type FilesContent } from './files'
import { buildLine } from './line'
import { projectTitle } from './meta'
import { entryPath, lineRowId } from './routes'
import type { Achievement, Project, TimelineItem, Work } from './schema'
import projectsJson from './projects.json'
import workJson from './work.json'
import timelineJson from './timeline.json'
import achievementsJson from './achievements.json'
import { site } from '../config/site'

const real: FilesContent = {
  projects: projectsJson as unknown as Project[],
  work: workJson as unknown as Work[],
  timeline: timelineJson as unknown as TimelineItem[],
  achievements: achievementsJson as unknown as Achievement[],
  site,
}
const files = buildFiles(real)
const file = (path: string) => findFile(files, path) as FileDoc
const sheetNames = (path: string) => SHEETS[file(path).kind]

describe('the case files: which sheets each kind gets', () => {
  it.each([
    ['/projects/socra', 'major', ['cover', 'stack', 'brief', 'readme', 'evidence']],
    ['/projects/dbllm', 'major', ['cover', 'stack', 'brief', 'readme', 'evidence']],
    ['/projects/ttt', 'learning', ['cover', 'stack', 'evidence']],
    ['/work/astro', 'company', ['cover', 'files']],
    ['/work/astro/gateway', 'restricted', ['cover', 'stack', 'learned']],
    ['/file/cbs8', 'event', ['cover', 'brief']],
    ['/file/pyds', 'record', ['cover', 'brief']],
    ['/file/btech', 'record', ['cover', 'brief']],
    ['/file/now', 'record', ['cover', 'brief']],
    ['/file/ion', 'record', ['cover', 'brief']],
  ])('%s is a %s file: %j', (path, kind, sheets) => {
    expect(file(path).kind).toBe(kind)
    expect(sheetNames(path)).toEqual(sheets)
  })

  it('has one file per project, company, case file, timeline entry, certificate and record, plus Now, at unique paths', () => {
    const jobs = real.timeline.filter((t) => t.type === 'WORK' && real.work.some((w) => w.slug === t.slug)).length
    const expected = real.projects.length + real.work.length + real.work.reduce((n, w) => n + w.caseFiles.length, 0) + real.timeline.length - jobs + real.achievements.length + 1
    expect(files).toHaveLength(expected)
    expect(new Set(files.map((f) => f.path)).size).toBe(files.length)
    expect(findFile(files, '/file/astro')).toBeUndefined() // a job of work.json is its company page
  })

  it('has a file for every link of the line, which leads back to that row', () => {
    const line = buildLine(real, { detail: 'everything' })
    for (const row of line.rows) {
      if (row.type !== 'stop' && row.type !== 'branch') continue
      const doc = findFile(files, entryPath(row.card))
      expect(doc, entryPath(row.card)).toBeDefined()
      expect(doc!.lineRow).toBe(lineRowId(row.card))
      expect(doc!.highlight).toBe(row.card.major)
    }
  })

  it('finds a file with or without a trailing slash, and nothing for an unknown path', () => {
    expect(findFile(files, '/file/ion/')?.title).toBe('ION Group')
    for (const path of ['/projects/nope', '/work/nope', '/work/astro/nope', '/file/nope', '/']) expect(findFile(files, path), path).toBeUndefined()
  })
})

describe('the case files: what they say', () => {
  it('fills a major project from its record, as the prototype does', () => {
    const socra = file('/projects/socra')
    expect(socra).toMatchObject({ code: 'P-10', title: 'Socra', status: 'active', readme: false, repoUrl: undefined, links: [] })
    expect(socra.form).toEqual([{ k: 'OPENED', v: 'Sep 2026' }, { k: 'STATUS', v: 'Active' }, { k: 'ROLE', v: 'Design and build, solo' }])
    if (socra.kind !== 'major') throw new Error('not major')
    expect(socra.architecture?.nodes[0]).toBe('Load context')
    expect(socra.stack[0]).toEqual({ k: 'Next.js 16, React 19, TypeScript, Tailwind', v: 'The web app and staff console' })
    expect(socra.shots.map((s) => s.src)).toEqual(['/project_images/socra/1.webp', '/project_images/socra/2.webp'])
  })

  it('keeps a note among the links as text with no address (the TMDb attribution)', () => {
    const movie = file('/projects/movie')
    if (movie.kind !== 'major') throw new Error('not major')
    expect(movie.links.at(-1)).toEqual({ label: 'This product uses the TMDB API but is not endorsed or certified by TMDB.' })
  })

  it('gives a company its period, role, promotion and mode, and lists its case files', () => {
    const astro = file('/work/astro')
    if (astro.kind !== 'company') throw new Error('not a company')
    expect(astro.code).toBe('W-02')
    expect(astro.form.map((f) => f.k)).toEqual(['PERIOD', 'ROLE', 'PROMOTED', 'MODE'])
    expect(astro.files.map((f) => f.path)).toEqual(['/work/astro/jyotiq', '/work/astro/poco', '/work/astro/core', '/work/astro/gateway', '/work/astro/dwh'])
    expect(file('/work/vcare').code).toBe('W-01')
  })

  it('gives a case file its company, so it can go back to it', () => {
    const gateway = file('/work/astro/gateway')
    if (gateway.kind !== 'restricted') throw new Error('not a case file')
    expect(gateway.company).toEqual({ path: '/work/astro', title: 'Astroraaga AI' })
    expect(gateway.lineRow).toBe('journey-work-astro')
    expect(gateway.flow.nodes[0]).toBe('Client')
  })

  it('numbers files that have no code of their own, oldest first', () => {
    expect(['/file/sih24', '/file/cbs7', '/file/cn25', '/file/sih25', '/file/cbs8', '/file/cn26'].map((p) => file(p).code)).toEqual(['H-01', 'H-02', 'H-03', 'H-04', 'H-05', 'H-06'])
    expect(file('/file/c10').code).toBe('E-01')
    expect(file('/file/py').code).toBe('C-01')
  })

  it('stamps each file by its status', () => {
    expect(['/projects/socra', '/projects/dbllm', '/projects/ttt', '/work/astro', '/file/cbs8', '/file/ion'].map((p) => file(p).status)).toEqual([
      'active', 'solved', 'learning', 'restricted', 'record', 'future',
    ])
  })

  it('dates "Now" from site.asOf, and links a certificate to its credential', () => {
    expect(file('/file/now').form[0]).toEqual({ k: 'DATE', v: 'Dec 2026' })
    const now = buildFiles({ ...real, site: { ...real.site, asOf: '2027-03' } })
    expect(findFile(now, '/file/now')!.form[0]).toEqual({ k: 'DATE', v: 'Mar 2027' })
    const pyds = file('/file/pyds')
    if (pyds.kind !== 'record') throw new Error('not a record')
    expect(pyds.links).toHaveLength(1)
    expect(pyds.links[0].label).toBe('View the certificate ↗')
  })

  it('gives every page its own title and description; projects keep their structured data', () => {
    for (const f of files) {
      expect(f.meta.path).toBe(f.path)
      expect(f.meta.title).toBe(projectTitle(f.title))
      expect(f.meta.description.length, f.path).toBeGreaterThan(10)
      expect(f.meta.description.length, f.path).toBeLessThanOrEqual(160)
      expect(f.meta.noindex).toBeUndefined()
      expect(Boolean(f.meta.name), f.path).toBe(f.kind === 'major' || f.kind === 'learning')
    }
  })
})

describe('the case files: next file and sheets', () => {
  const order = (start: string) => {
    const seen = [start]
    let at = nextFile(files, file(start))
    while (at && at.path !== start) {
      seen.push(at.path)
      at = nextFile(files, at)
    }
    return seen
  }

  it('goes to the next file of the same kind, in the order of the line, and wraps round', () => {
    expect(order('/projects/socra')).toEqual(['/projects/socra', '/projects/med', '/projects/dbllm', '/projects/food', '/projects/movie'])
    expect(order('/projects/lab')).toEqual(['/projects/lab', '/projects/car', '/projects/ttt', '/projects/binge', '/projects/contact'])
    expect(order('/file/cn26')).toEqual(['/file/cn26', '/file/cbs8', '/file/sih25', '/file/cn25', '/file/cbs7', '/file/sih24'])
    expect(order('/work/astro')).toEqual(['/work/astro', '/work/vcare'])
    expect(order('/work/astro/jyotiq')).toEqual([
      '/work/astro/jyotiq', '/work/astro/poco', '/work/astro/core', '/work/astro/gateway', '/work/astro/dwh', '/work/vcare/nutri', '/work/vcare/retr',
    ])
    expect(order('/file/ion')).toEqual(['/file/ion', '/file/now', '/file/net19', '/file/bad19'])
  })

  it('opens the sheet the URL names when the file has it, else the cover', () => {
    const socra = file('/projects/socra')
    expect(sheetOf(socra, 'readme')).toBe('readme')
    expect(sheetOf(socra, null)).toBe('cover')
    expect(sheetOf(socra, 'files')).toBe('cover')
    expect(sheetOf(socra, 'nonsense')).toBe('cover')
    expect(sheetOf(file('/work/astro'), 'files')).toBe('files')
  })

  it('makes the file of a project on its own (the admin preview), even without a status yet', () => {
    const draft = projectDoc({ id: 'x', slug: 'draft', title: 'Draft', description: 'D', techStack: [], tags: [], imageUrl: '' } as unknown as Project)
    expect(draft).toMatchObject({ kind: 'learning', status: 'learning', code: 'P-??', path: '/projects/draft' })
  })
})
