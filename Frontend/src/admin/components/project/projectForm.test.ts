// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { normalizeItem } from '../../../../admin-server/content-store'
import projects from '../../../content/projects.json'
import { emptyForm, formToProject, toForm, toPayload, validateForm, type ProjectForm, toItem } from './projectForm'
import type { Project } from '../../types'

const full: Project = {
  tier: 'major',
  caseStatus: 'active',
  id: 'p1',
  slug: 'full-project',
  title: 'Full',
  summary: 'Short',
  description: 'Long description',
  techStack: ['React', 'Node.js'],
  tags: ['Web'],
  imageUrl: '/project_images/a.png',
  imageAlt: 'Alt',
  githubUrl: 'https://github.com/o/r',
  demoUrl: 'https://demo.dev',
  featured: true,
  status: 'live',
  projectType: 'personal',
  role: 'Developer',
  periodLabel: '2025',
  teamSize: 1,
  problem: 'Problem',
  approach: 'Approach',
  architectureImage: { src: '/project_images/arch.png', alt: 'Diagram', caption: 'Flow' },
  highlights: ['One', 'Two'],
  stackDetails: [{ name: 'React', purpose: 'UI' }],
  metrics: [{ value: '91%', label: 'R²', context: 'Held-out set' }, { value: '5k', label: 'rows' }],
  challenges: 'Hard',
  learnings: 'Much',
  screenshots: [{ src: '/project_images/s1.png', alt: 'One', caption: 'First' }, { src: '/project_images/s2.png', alt: 'Two' }],
  readme: { repo: 'o/r', path: 'apps/web', ref: 'main' },
  sortOrder: 3,
}

// What the admin server stores for a form: normalizeItem is what applyChange runs on it.
const stored = (form: ProjectForm, id: string) => normalizeItem('projects', toPayload(form), id)
// An update, as the modal sends it: over the stored record, through JSON like the real request.
const updated = (form: ProjectForm, existing: Project) =>
  normalizeItem('projects', JSON.parse(JSON.stringify(toItem(form, existing))), existing.id)

describe('toForm / toPayload round trip', () => {
  it('stores every real project exactly as it is when the form is saved untouched', () => {
    for (const project of projects as Project[]) {
      const out = updated(toForm(project), project)
      expect(out).toEqual(project)
      expect(JSON.stringify(out)).toBe(JSON.stringify(project)) // same key order too
    }
  })

  it('round-trips a record that uses every field', () => {
    expect(updated(toForm(full), full)).toEqual({ ...full, id: full.id })
  })

  it('round-trips readme false and omitted readme', () => {
    expect(stored(toForm({ ...full, readme: false }), 'p1').readme).toBe(false)
    const { readme, ...without } = full
    expect(readme).toBeTruthy()
    expect(stored(toForm(without as Project), 'p1')).not.toHaveProperty('readme')
  })

  it('keeps a missing demoUrl missing', () => {
    const { demoUrl, ...without } = full
    expect(demoUrl).toBeTruthy()
    expect(toForm(without as Project).demoUrl).toBe('')
    expect(stored(toForm(without as Project), 'p1')).not.toHaveProperty('demoUrl')
  })
})

describe('toPayload', () => {
  const filled = (o: Partial<ProjectForm> = {}): ProjectForm => ({
    ...emptyForm(2),
    title: ' Title ',
    slug: ' my-slug ',
    description: 'd',
    imageUrl: '/a.png',
    githubUrl: 'https://github.com/o/r',
    techStack: ' A, B ,, C',
    ...o,
  })

  it('trims, splits lists, and turns blank optional fields into nothing at all once normalized', () => {
    const out = stored(filled(), 'p9')
    expect(out).toEqual({
      id: 'p9',
      slug: 'my-slug',
      title: 'Title',
      description: 'd',
      techStack: ['A', 'B', 'C'],
      tags: [],
      imageUrl: '/a.png',
      githubUrl: 'https://github.com/o/r',
      sortOrder: 2,
      // the v3 fields a new project is given
      tier: 'learning',
      caseStatus: 'learning',
    })
  })

  it('maps the README choice: auto -> omitted, off -> false, custom -> object without blank parts', () => {
    expect(stored(filled(), 'p').readme).toBeUndefined()
    expect(stored(filled({ readmeMode: 'off' }), 'p').readme).toBe(false)
    expect(stored(filled({ readmeMode: 'custom', readmeRepo: ' o/r ' }), 'p').readme).toEqual({ repo: 'o/r' })
    expect(stored(filled({ readmeMode: 'custom', readmeRepo: 'o/r', readmePath: 'a', readmeRef: 'dev' }), 'p').readme).toEqual({ repo: 'o/r', path: 'a', ref: 'dev' })
  })

  it('leaves out an empty architecture figure and fully blank rows', () => {
    const out = stored(
      filled({ highlights: [{ text: ' ' }, { text: 'Real' }], stackDetails: [{ name: '', purpose: '' }], metrics: [{ value: '', label: '', context: '' }], screenshots: [{ src: '', alt: '', caption: '' }] }),
      'p'
    )
    expect(out).not.toHaveProperty('architectureImage')
    expect(out.highlights).toEqual(['Real'])
    for (const key of ['stackDetails', 'metrics', 'screenshots']) expect(out).not.toHaveProperty(key)
  })

  it('does not save featured: false', () => {
    expect(stored(filled({ featured: false }), 'p')).not.toHaveProperty('featured')
    expect(stored(filled({ featured: true }), 'p').featured).toBe(true)
  })

  it('converts numbers', () => {
    const out = stored(filled({ teamSize: '4', sortOrder: '7' }), 'p')
    expect(out.teamSize).toBe(4)
    expect(out.sortOrder).toBe(7)
  })
})

describe('validateForm', () => {
  const ok = (o: Partial<ProjectForm> = {}): ProjectForm => ({
    ...emptyForm(1),
    title: 'T',
    slug: 'a-slug',
    description: 'd',
    imageUrl: '/a.png',
    githubUrl: 'https://github.com/o/r',
    ...o,
  })

  it('accepts the real projects', () => {
    for (const p of projects as Project[]) expect(validateForm(toForm(p), [])).toEqual({})
  })

  it('requires title, description, slug and cover image (the repository link is optional)', () => {
    expect(Object.keys(validateForm(emptyForm(1), [])).sort()).toEqual(['description', 'imageUrl', 'slug', 'title'])
  })

  it('checks the slug format and duplicates', () => {
    expect(validateForm(ok({ slug: 'Bad Slug' }), []).slug).toMatch(/lowercase/)
    expect(validateForm(ok({ slug: 'ab' }), []).slug).toMatch(/3 to 60/)
    expect(validateForm(ok({ slug: 'taken' }), ['taken']).slug).toMatch(/already uses "taken"/)
    expect(validateForm(ok(), ['other'])).toEqual({})
  })

  it('checks summary length, URLs, order and team size', () => {
    expect(validateForm(ok({ summary: 'x'.repeat(161) }), []).summary).toBeTruthy()
    expect(validateForm(ok({ summary: 'x'.repeat(160) }), [])).toEqual({})
    expect(validateForm(ok({ githubUrl: 'nope' }), []).githubUrl).toBeTruthy()
    expect(validateForm(ok({ demoUrl: 'nope' }), []).demoUrl).toBeTruthy()
    expect(validateForm(ok({ demoUrl: '' }), [])).toEqual({})
    expect(validateForm(ok({ sortOrder: '-1' }), []).sortOrder).toBeTruthy()
    expect(validateForm(ok({ teamSize: '0' }), []).teamSize).toBeTruthy()
    expect(validateForm(ok({ teamSize: '2.5' }), []).teamSize).toBeTruthy()
  })

  it('checks rows: alt text on screenshots and the architecture figure, complete stack rows and metrics', () => {
    expect(validateForm(ok({ screenshots: [{ src: '/s.png', alt: '', caption: '' }] }), []).screenshots).toMatch(/alt text/)
    expect(validateForm(ok({ screenshots: [{ src: '', alt: '', caption: '' }] }), [])).toEqual({})
    expect(validateForm(ok({ architecture: { src: '/a.png', alt: '', caption: '' } }), []).architecture).toBeTruthy()
    expect(validateForm(ok({ stackDetails: [{ name: 'React', purpose: '' }] }), []).stackDetails).toBeTruthy()
    expect(validateForm(ok({ metrics: [{ value: '1', label: '', context: '' }] }), []).metrics).toBeTruthy()
  })

  it('checks the custom README repository', () => {
    expect(validateForm(ok({ readmeMode: 'custom', readmeRepo: '' }), []).readmeRepo).toBeTruthy()
    expect(validateForm(ok({ readmeMode: 'custom', readmeRepo: 'owner/repo' }), [])).toEqual({})
    expect(validateForm(ok({ readmeMode: 'auto', readmeRepo: 'garbage' }), [])).toEqual({}) // ignored unless custom
  })
})

describe('formToProject (the Preview tab)', () => {
  it('rebuilds an existing project from its form, ignoring blank values', () => {
    for (const project of projects as Project[]) {
      expect(formToProject(toForm(project), project.id, project)).toEqual(project)
    }
  })

  it('drops blank rows and empty lists, and keeps false and 0', () => {
    const form = { ...emptyForm(0), title: 'T', highlights: [{ text: ' ' }], metrics: [{ value: '', label: '', context: '' }], readmeMode: 'off' as const }
    const out = formToProject(form)
    expect(out).not.toHaveProperty('highlights')
    expect(out).not.toHaveProperty('metrics')
    expect(out.readme).toBe(false)
    expect(out.sortOrder).toBe(0)
  })

  it('has a placeholder slug and id for a form that is not filled in yet, and an invalid team size is left out', () => {
    const out = formToProject({ ...emptyForm(1), teamSize: 'abc' })
    expect(out.id).toBe('preview')
    expect(out.slug).toBe('preview')
    expect(out).not.toHaveProperty('teamSize')
    expect(formToProject({ ...emptyForm(1), teamSize: '3' }).teamSize).toBe(3)
  })
})
