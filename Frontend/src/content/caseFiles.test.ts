import { describe, expect, it } from 'vitest'
import projectsJson from './projects.json'
import { latestCaseFile } from './caseFiles'
import type { Project } from './schema'

const project = (slug: string, tier: Project['tier'], start?: string): Project =>
  ({ slug, title: slug, tier, ...(start ? { period: { start, end: null } } : {}) }) as unknown as Project

describe('latestCaseFile', () => {
  it('is the Major project with the latest start month', () => {
    const list = [project('a', 'major', '2025-04'), project('b', 'major', '2026-06'), project('c', 'major', '2025-12')]
    expect(latestCaseFile(list)?.slug).toBe('b')
  })

  it('ignores projects that are not Major, however recent', () => {
    const list = [project('old', 'major', '2024-01'), project('new', 'learning', '2027-01')]
    expect(latestCaseFile(list)?.slug).toBe('old')
  })

  it('gives a tie to the project listed first', () => {
    const list = [project('first', 'major', '2026-09'), project('second', 'major', '2026-09')]
    expect(latestCaseFile(list)?.slug).toBe('first')
  })

  it('skips a project without a period, and is undefined when there is no Major project', () => {
    expect(latestCaseFile([project('undated', 'major'), project('dated', 'major', '2020-01')])?.slug).toBe('dated')
    expect(latestCaseFile([project('x', 'learning', '2026-01')])).toBeUndefined()
    expect(latestCaseFile([])).toBeUndefined()
  })

  it('in the real content, no Major project starts after the one it picks', () => {
    const projects = projectsJson as unknown as Project[]
    const latest = latestCaseFile(projects)!
    expect(latest.tier).toBe('major')
    for (const p of projects.filter((q) => q.tier === 'major')) expect(p.period!.start <= latest.period!.start, p.slug).toBe(true)
  })
})
