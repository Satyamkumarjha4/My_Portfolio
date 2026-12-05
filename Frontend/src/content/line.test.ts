import { describe, expect, it, vi } from 'vitest'
import { buildLine, skillStops, skillUsage, type LineContent, type LineOptions, type Row, type Segment } from './line'
import type { Achievement, Project, TimelineItem, Work } from './schema'
import projectsJson from './projects.json'
import workJson from './work.json'
import timelineJson from './timeline.json'
import achievementsJson from './achievements.json'
import { site } from '../config/site'

const project = (slug: string, start: string, end: string | null, o: Partial<Project> = {}): Project => ({
  id: slug, slug, title: slug.toUpperCase(), description: `${slug} description`, techStack: [], tags: [], imageUrl: '/a.png',
  tier: 'learning', caseStatus: 'learning', period: { start, end }, ...o,
})
const job = (slug: string, start: string, end: string | null, o: Partial<Work> = {}): Work => ({
  id: slug, slug, company: slug, role: 'Developer', mode: 'Remote', tagline: 't', period: { start, end }, caseFiles: [], ...o,
})
const entry = (slug: string, type: TimelineItem['type'], startDate: string, o: Partial<TimelineItem> = {}): TimelineItem => ({
  id: slug, slug, type, title: slug, date: startDate.slice(0, 4), description: `${slug} description`, startDate, ...o,
})
const award = (slug: string, date: string, o: Partial<Achievement> = {}): Achievement => ({
  id: slug, slug, title: slug, date, overview: 'o', category: 'certification', ...o,
})

const NOW = '2026-12'
const content = (o: Partial<LineContent> = {}): LineContent => ({
  projects: [], work: [], timeline: [], achievements: [],
  site: { statusLine: 'Now · testing', asOf: NOW, now: { tagline: 'Here.' } },
  ...o,
})

const asOf = (c: LineContent, month: string): LineContent => ({ ...c, site: { ...c.site, asOf: month } })
const build = (c: LineContent, o: Partial<LineOptions> = {}) => buildLine(c, { detail: 'everything', ...o })

const cards = (rows: Row[]) => rows.flatMap((r) => ('card' in r ? [r] : []))
const refs = (rows: Row[]) => cards(rows).map((r) => (r.type === 'promotion' ? `${r.card.ref}:promotion` : r.card.ref))
const laneOf = (rows: Row[], ref: string) => cards(rows).find((r) => r.type === 'branch' && r.card.ref === ref)?.lane
const indexOf = (rows: Row[], type: Row['type'], ref: string) =>
  rows.findIndex((r) => r.type === type && (('card' in r && r.card.ref === ref) || ('ref' in r && r.ref === ref)))
const has = (row: Row, kind: Segment['kind'], lane: number) => row.segments.some((s) => s.kind === kind && s.lane === lane)

describe('buildLine: lanes', () => {
  const c = content({
    timeline: [entry('school', 'EDUCATION', '2020-06-01', { start: '2020-06', end: '2022-05' })],
    work: [job('acme', '2025-01', '2025-06')],
    projects: [
      project('one', '2025-01', '2025-04'),
      project('two', '2025-02', '2025-03'), // overlaps one
      project('three', '2025-04', '2025-05'), // starts in the month one ends: one's lane is free
      project('four', '2025-06', '2025-06'), // after everything: back to the first lane
    ],
  })

  it('puts education in lane 1, work in lane 2 and projects in the first free lane from 3', () => {
    const { rows, lanes } = build(c)
    expect(laneOf(rows, 'school')).toBe(1)
    expect(laneOf(rows, 'acme')).toBe(2)
    expect([laneOf(rows, 'one'), laneOf(rows, 'two'), laneOf(rows, 'three'), laneOf(rows, 'four')]).toEqual([3, 4, 3, 3])
    expect(lanes).toBe(5)
  })

  it('always leaves room for the education and work lanes', () => {
    expect(build(content()).lanes).toBe(3)
  })

  it('draws each branch from its merge (above) to its fork (below), with rails in between', () => {
    const { rows } = build(c)
    const top = indexOf(rows, 'merge', 'one')
    const bottom = indexOf(rows, 'branch', 'one')
    expect(top).toBeLessThan(bottom)
    expect(has(rows[top], 'merge', 3)).toBe(true)
    expect(has(rows[bottom], 'fork', 3)).toBe(true)
    for (let i = top + 1; i < bottom; i++) expect(has(rows[i], 'rail', 3), `row ${i}`).toBe(true)
    expect(rows[bottom].segments.some((s) => s.kind === 'mark' && s.lane === 0)).toBe(true)
    // a reused lane: three starts above the point where one ended
    expect(indexOf(rows, 'branch', 'three')).toBeLessThan(top)
  })

  it('says when a branch merged back', () => {
    const { rows } = build(c)
    expect(rows[indexOf(rows, 'merge', 'one')]).toMatchObject({ title: 'ONE', month: 'Apr 2025' })
    expect(rows[indexOf(rows, 'merge', 'four')]).toMatchObject({ month: 'Jun 2025' })
  })
})

describe('buildLine: Now and open branches', () => {
  const c = content({
    timeline: [
      entry('degree', 'EDUCATION', '2023-08-01', { start: '2023-08' }),
      entry('next', 'WORK', '2027-06-01', { future: true, highlight: true, date: '2027' }),
    ],
    projects: [project('running', '2026-06', null), project('planned-end', '2026-07', '2027-02'), project('done', '2026-01', '2026-02')],
  })

  it('generates "Now" from the site data, in the month of site.asOf', () => {
    const line = build(c)
    expect(line.rows[line.nowRow]).toMatchObject({ type: 'stop', card: { ref: 'now', title: 'Now · testing', subtitle: 'Here.', when: 'Dec 2026' } })
    const other = buildLine({ ...c, site: { statusLine: 'Elsewhere', asOf: '2027-01', now: { tagline: 'x' } } })
    expect(other.rows[other.nowRow]).toMatchObject({ card: { title: 'Elsewhere', when: 'Jan 2027' } })
  })

  it("does not read the visitor's clock", () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2031-03-15T12:00:00Z'))
      expect(build(c).rows[build(c).nowRow]).toMatchObject({ card: { when: 'Dec 2026' } })
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a future stop above Now until asOf passes it, then below', () => {
    const before = build(asOf(c, '2027-05'))
    expect(indexOf(before.rows, 'stop', 'next')).toBeLessThan(before.nowRow)
    const after = build(asOf(c, '2027-07'))
    expect(indexOf(after.rows, 'stop', 'next')).toBeGreaterThan(after.nowRow)
  })

  it('puts the future stop above Now on a dashed line, and the past below on a solid one', () => {
    const { rows, nowRow } = build(c)
    const future = indexOf(rows, 'stop', 'next')
    expect(future).toBeLessThan(nowRow)
    expect(rows[future]).toMatchObject({ card: { status: 'future', category: 'career', when: '2027' } })
    expect(rows[future].segments).toContainEqual(expect.objectContaining({ kind: 'mark', future: true }))
    const main = (row: Row) => row.segments.filter((s) => s.kind === 'rail' && s.lane === 0).map((s) => s.kind === 'rail' && s.dashed)
    expect(main(rows[future]).every((d) => d === true)).toBe(true)
    expect(main(rows[nowRow])).toEqual([true, false])
    expect(main(rows[nowRow + 1])).toEqual([false])
    expect(rows.at(-1)!.segments).toContainEqual(expect.objectContaining({ kind: 'rail', lane: 0, to: 'middle' }))
  })

  it('ends open branches at the Now row, including one whose end is still to come', () => {
    const { rows, nowRow } = build(c)
    for (const ref of ['degree', 'running', 'planned-end']) {
      const lane = laneOf(rows, ref)!
      expect(has(rows[nowRow], 'merge', lane), ref).toBe(true)
      expect(indexOf(rows, 'merge', ref), ref).toBe(-1)
    }
    expect(indexOf(rows, 'merge', 'done')).toBeGreaterThan(nowRow)
    expect(laneOf(rows, 'running')).not.toBe(laneOf(rows, 'planned-end'))
  })

  it('leaves out a branch that has not started yet', () => {
    expect(refs(buildLine(asOf(c, '2026-05'), { detail: 'everything' }).rows)).not.toContain('running')
  })
})

describe('buildLine: rows', () => {
  it('runs newest first with a divider before each year', () => {
    const { rows } = build(content({ achievements: [award('old', '2019-10-01'), award('mid', '2024-03-05'), award('late', '2024-11-01')] }))
    expect(rows.map((r) => (r.type === 'year' ? r.year : 'card' in r ? r.card.ref : r.type))).toEqual([2026, 'now', 2024, 'late', 'mid', 2019, 'old'])
  })

  it('shows a promotion as a stop on the work lane, inside the branch', () => {
    const { rows } = build(content({ work: [job('acme', '2025-11', '2026-10', { promotion: { date: '2026-06', title: 'Promoted' } })] }))
    const promotion = indexOf(rows, 'promotion', 'acme')
    expect(promotion).toBeGreaterThan(indexOf(rows, 'merge', 'acme'))
    expect(promotion).toBeLessThan(indexOf(rows, 'branch', 'acme'))
    expect(rows[promotion]).toMatchObject({ lane: 2, card: { title: 'Promoted', subtitle: 'Developer at acme.', when: 'Jun 2026' } })
    expect(rows[promotion].segments).toContainEqual(expect.objectContaining({ kind: 'mark', lane: 2 }))
  })

  it.each(['2025-11', '2026-10'])('keeps a promotion in the first or last month (%s) inside the branch', (date) => {
    const { rows } = build(content({ work: [job('acme', '2025-11', '2026-10', { promotion: { date, title: 'P' } })] }))
    const promotion = indexOf(rows, 'promotion', 'acme')
    expect(promotion).toBeGreaterThan(indexOf(rows, 'merge', 'acme'))
    expect(promotion).toBeLessThan(indexOf(rows, 'branch', 'acme'))
  })

  it('does not draw a job twice when the timeline also lists it', () => {
    const c = content({ work: [job('acme', '2025-01', '2025-06')], timeline: [entry('acme', 'WORK', '2025-01-01', { start: '2025-01', end: '2025-06' })] })
    expect(refs(build(c).rows).filter((r) => r === 'acme')).toHaveLength(1)
  })

  it('draws a WORK entry that work.json does not have', () => {
    const c = content({ timeline: [entry('other', 'WORK', '2025-01-01', { start: '2025-01', end: '2025-06' })] })
    expect(laneOf(build(c).rows, 'other')).toBe(2)
  })

  it('fills a certificate card from the issuer and overview when it has no tagline', () => {
    const { rows } = build(content({ achievements: [award('c', '2025-05-01', { issuer: 'NPTEL', overview: 'Twelve weeks.' })] }))
    expect(cards(rows).find((r) => r.card.ref === 'c')!.card).toMatchObject({ subtitle: 'NPTEL. Twelve weeks.', when: 'May 2025', category: 'cert' })
  })
})

describe('buildLine: filters', () => {
  const c = content({
    projects: [project('web', '2025-01', '2025-02', { techStack: ['React', 'Node.js'] }), project('ml', '2025-03', '2025-04', { tier: 'major', caseStatus: 'solved', techStack: ['Python'] })],
    work: [job('acme', '2025-05', '2025-06', {
      caseFiles: [{ slug: 'x', code: 'W', title: 'X', tagline: 't', period: { start: '2025-05', end: '2025-06' }, roleLine: 'r', status: 'restricted', tags: [], skills: ['Django'], stack: ['DuckDB'], topics: [], learned: [], decisions: [], flow: { nodes: [] } }],
    })],
    timeline: [entry('hack', 'HACKATHON', '2025-07-01', { skills: ['Python'] }), entry('school', 'EDUCATION', '2020-05-01'), entry('next', 'WORK', '2027-06-01', { future: true, highlight: true })],
    achievements: [award('cert', '2025-08-01'), award('sport', '2019-10-01', { category: 'other' })],
  })
  const shown = (o: Partial<LineOptions>) => [...new Set(refs(build(c, o).rows))].sort()

  it.each([
    [['career'], ['acme', 'next', 'now']],
    [['edu'], ['now', 'school', 'sport']],
    [['proj'], ['ml', 'now', 'web']],
    [['hack'], ['hack', 'now']],
    [['cert'], ['cert', 'now']],
    [['proj', 'hack'], ['hack', 'ml', 'now', 'web']],
  ] as const)('shows %j, and always "Now"', (filter, expected) => {
    expect(shown({ filter, detail: 'highlights' })).toEqual(expected)
  })

  it('filters by skill across projects, case files (skills and stack) and events', () => {
    expect(shown({ skill: 'Python', detail: 'highlights' })).toEqual(['hack', 'ml', 'now'])
    expect(shown({ skill: 'Django' })).toEqual(['acme', 'now'])
    expect(shown({ skill: 'DuckDB' })).toEqual(['acme', 'now'])
    expect(shown({ skill: 'node js' })).toEqual(['now', 'web']) // spelling and case do not matter
  })

  it('combines a category with a skill', () => {
    expect(shown({ skill: 'Python', filter: ['proj'] })).toEqual(['ml', 'now'])
  })

  it('shows only highlights by default, and everything on request', () => {
    expect(refs(buildLine(c).rows).sort()).toEqual(['acme', 'ml', 'next', 'now'])
    expect(shown({ detail: 'everything' })).toEqual(['acme', 'cert', 'hack', 'ml', 'next', 'now', 'school', 'sport', 'web'])
    expect(shown({ filter: [], detail: 'highlights' })).toEqual(['acme', 'ml', 'next', 'now']) // an empty filter is no filter
  })

  it('gives each card its tag line and its own name, as the prototype words them', () => {
    const tagged = build(c)
    const byRef = Object.fromEntries(cards(tagged.rows).map((r) => [`${r.type}:${r.card.ref}`, r.card]))
    expect(byRef['branch:ml']).toMatchObject({ tag: 'PROJECT · SOLVED', name: 'ML', title: 'ML' })
    expect(byRef['branch:web']).toMatchObject({ tag: 'PROJECT · LEARNING', name: 'WEB' })
    expect(byRef['branch:acme']).toMatchObject({ tag: 'WORK · RESTRICTED FILE', name: 'acme' })
    expect(byRef['stop:hack'].tag).toBe('HACKATHON')
    expect(byRef['stop:school'].tag).toBe('MILESTONE')
    expect(byRef['stop:next'].tag).toBe('NEXT STATION · UNDER CONSTRUCTION')
    expect(byRef['stop:cert'].tag).toBe('CERTIFICATE')
    expect(byRef['stop:sport'].tag).toBe('MILESTONE')
    expect(byRef['stop:now']).toMatchObject({ tag: 'MILESTONE', name: 'Now' })
    const promoted = build(content({ work: [job('acme', '2025-11', '2026-10', { promotion: { date: '2026-06', title: 'P' } })] }))
    expect(cards(promoted.rows).find((r) => r.type === 'promotion')!.card.tag).toBe('WORK · PROMOTION')
    const degree = build(content({ timeline: [entry('school', 'EDUCATION', '2020-06-01', { start: '2020-06', end: '2022-05' })] }))
    expect(cards(degree.rows)[1].card.tag).toBe('EDUCATION')
  })

  it("names a merge by the branch's own name, not its title on the line", () => {
    const { rows } = build(c)
    expect(rows[indexOf(rows, 'merge', 'ml')]).toMatchObject({ title: 'ML', source: 'project' })
  })

  it('keeps the status out of the title (the tag line says it)', () => {
    const titles = Object.fromEntries(cards(build(c).rows).map((r) => [r.card.ref, r.card.title]))
    expect(titles.ml).toBe('ML')
    expect(titles.web).toBe('WEB')
  })

  it('counts every entry per category, whatever categories are picked', () => {
    expect(build(c, { filter: ['cert'] }).counts).toEqual({ career: 2, edu: 2, proj: 2, hack: 1, cert: 1 })
  })

  it('counts only the entries that use the skill when a skill is picked', () => {
    expect(build(c, { skill: 'Python' }).counts).toEqual({ career: 0, edu: 0, proj: 1, hack: 1, cert: 0 })
    expect(build(c, { skill: 'Python', filter: ['cert'] }).counts).toEqual({ career: 0, edu: 0, proj: 1, hack: 1, cert: 0 })
  })

  it('is empty, with only "Now", when nothing matches', () => {
    const line = build(c, { skill: 'COBOL' })
    expect(line.empty).toBe(true)
    expect(line.rows.map((r) => r.type)).toEqual(['year', 'stop'])
    expect(build(c, { filter: ['cert'] }).empty).toBe(false)
  })

  it('copes with no content at all', () => {
    const line = build(content())
    expect(line).toMatchObject({ empty: true, nowRow: 1, lanes: 3 })
    expect(line.rows).toHaveLength(2)
  })

  it('does not change what it is given, and gives the same answer twice', () => {
    const before = JSON.stringify(c)
    expect(build(c)).toEqual(build(c))
    expect(JSON.stringify(c)).toBe(before)
  })
})

describe('buildLine: the real content', () => {
  const real: LineContent = {
    projects: projectsJson as unknown as Project[],
    work: workJson as unknown as Work[],
    timeline: timelineJson as unknown as TimelineItem[],
    achievements: achievementsJson as unknown as Achievement[],
    site,
  }
  const everything = buildLine(real, { detail: 'everything' })

  it('draws every project, job, education entry, event, certificate and sports record once, plus Now', () => {
    const total = real.projects.length + real.work.length + (real.timeline.length - real.work.length) + real.achievements.length
    const shown = cards(everything.rows).filter((r) => r.type !== 'promotion')
    expect(shown).toHaveLength(total + 1)
    expect(new Set(shown.map((r) => r.card.ref)).size).toBe(total + 1)
  })

  it('highlights the same entries as the prototype', () => {
    const line = buildLine(real)
    expect(refs(line.rows)).toEqual(['ion', 'now', 'socra', 'astro:promotion', 'med', 'dbllm', 'cn26', 'cbs8', 'astro', 'food', 'movie', 'vcare', 'btech'])
  })

  it('gives the real projects their lanes', () => {
    const lanes = Object.fromEntries(real.projects.map((p) => [p.slug, laneOf(everything.rows, p.slug)]))
    expect(lanes).toEqual({ contact: 3, binge: 4, ttt: 3, car: 3, movie: 3, food: 5, dbllm: 3, med: 4, lab: 3, socra: 5 })
  })

  it('keeps the open branches (B.Tech, MedPredict, Socra) ending at Now', () => {
    for (const ref of ['btech', 'med', 'socra']) {
      expect(has(everything.rows[everything.nowRow], 'merge', laneOf(everything.rows, ref)!), ref).toBe(true)
    }
  })

  it('takes the toolkit filter from the projects and case files', () => {
    const shown = new Set(refs(buildLine(real, { skill: 'LangGraph' }).rows))
    expect([...shown].sort()).toEqual(['astro', 'astro:promotion', 'dbllm', 'now', 'socra'])
  })
})

describe('skillStops: the toolkit\'s list for a skill', () => {
  const file = (slug: string, start: string, skills: string[], stack: string[] = []) => ({
    slug, code: 'W', title: `File ${slug}`, tagline: 't', period: { start, end: start }, roleLine: 'r', status: 'restricted' as const, tags: [], skills, stack, topics: [], learned: [], decisions: [], flow: { nodes: [] },
  })
  const c = content({
    projects: [
      project('old', '2024-01', '2024-03', { techStack: ['Python'] }),
      project('big', '2026-02', null, { tier: 'major', caseStatus: 'active', techStack: ['python', 'React'] }),
    ],
    work: [job('acme', '2025-01', '2026-06', { company: 'Acme Labs', caseFiles: [file('one', '2025-02', ['Python']), file('two', '2025-09', [], ['Python']), file('three', '2026-01', ['Go'])] })],
    timeline: [entry('hack', 'HACKATHON', '2025-07-01', { skills: ['Python'] })],
  })

  it('lists every stop that used the skill, newest first, a company as its case files', () => {
    const stops = skillStops(c, 'Python')
    expect(stops.map((s) => s.key)).toEqual(['project-big', 'work-acme-two', 'timeline-hack', 'work-acme-one', 'project-old'])
    expect(stops.find((s) => s.key === 'work-acme-one')).toMatchObject({ source: 'work', ref: 'acme', file: 'one', tag: 'WORK · ACME LABS', title: 'File one', when: 'Feb 2025', major: true })
    expect(stops.find((s) => s.key === 'project-big')).toMatchObject({ tag: 'PROJECT · ACTIVE', title: 'BIG', when: 'Feb 2026 – now', major: true })
    expect(stops.find((s) => s.key === 'project-old')?.major).toBe(false)
    // The company itself is not a stop of its own here.
    expect(stops.some((s) => s.source === 'work' && !s.file)).toBe(false)
  })

  it('matches the skill in any spelling, and counts what it lists', () => {
    expect(skillStops(c, 'PYTHON')).toEqual(skillStops(c, 'Python'))
    expect(skillUsage(c)('python')).toBe(5)
    expect(skillUsage(c)('Go')).toBe(1)
    expect(skillUsage(c)('COBOL')).toBe(0)
  })
})
