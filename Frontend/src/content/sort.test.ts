import { describe, expect, it } from 'vitest'
import { sortAchievements, sortProjects, sortTechStacks, sortTimeline } from './sort'
import type { Achievement, Project, TechStack, TimelineItem } from './schema'

const project = (o: Partial<Project>): Project => ({
  id: 'x', slug: 'x-project', tier: 'learning', caseStatus: 'learning', title: 'T', description: 'd', techStack: [], tags: [], imageUrl: '/a.png',
  githubUrl: 'https://g.dev', demoUrl: 'https://d.dev', ...o,
})
const tech = (o: Partial<TechStack>): TechStack => ({
  id: 'x', name: 'N', category: 'Languages', proficiency: 50, description: 'd', iconName: 'i', ...o,
})
const tl = (o: Partial<TimelineItem>): TimelineItem => ({
  id: 'x', title: 'T', date: '2020', description: 'd', type: 'WORK', ...o,
})
const ach = (o: Partial<Achievement>): Achievement => ({
  id: 'x', title: 'T', date: '2024-01-01T00:00:00.000Z', overview: 'o', category: 'other', ...o,
})

describe('sortProjects', () => {
  it('orders by sortOrder, then title; a missing sortOrder counts as 0', () => {
    const out = sortProjects([
      project({ id: 'c', title: 'C', sortOrder: 2 }),
      project({ id: 'b', title: 'b' }),
      project({ id: 'a', title: 'A', sortOrder: 0 }),
      project({ id: 'd', title: 'D', sortOrder: 1 }),
    ])
    expect(out.map((p) => p.id)).toEqual(['a', 'b', 'd', 'c'])
  })
  it('does not mutate its input', () => {
    const input = [project({ id: 'b', title: 'B' }), project({ id: 'a', title: 'A' })]
    sortProjects(input)
    expect(input.map((p) => p.id)).toEqual(['b', 'a'])
  })
})

describe('sortAchievements', () => {
  it('puts the newest first', () => {
    const out = sortAchievements([
      ach({ id: 'old', date: '2019-10-15T00:00:00.000Z' }),
      ach({ id: 'new', date: '2025-05-17T00:00:00.000Z' }),
      ach({ id: 'mid', date: '2024-08-01' }),
    ])
    expect(out.map((a) => a.id)).toEqual(['new', 'mid', 'old'])
  })
})

describe('sortTechStacks', () => {
  it('orders categories by enum declaration (not alphabetically), then name', () => {
    const out = sortTechStacks([
      tech({ id: '1', category: 'Also familiar', name: 'Java' }),
      tech({ id: '2', category: 'Data', name: 'Postgres' }),
      tech({ id: '3', category: 'Languages', name: 'Python' }),
      tech({ id: '4', category: 'Frontend', name: 'React' }),
      tech({ id: '5', category: 'Languages', name: 'C' }),
    ])
    expect(out.map((t) => t.id)).toEqual(['5', '3', '2', '4', '1'])
  })
})

describe('sortTimeline', () => {
  it('orders by startDate desc, undated items last, ties by title', () => {
    const out = sortTimeline([
      tl({ id: 'none-b', title: 'B', startDate: null }),
      tl({ id: 'old', startDate: '2020-01-01T00:00:00.000Z' }),
      tl({ id: 'none-a', title: 'A' }),
      tl({ id: 'tie-z', title: 'Z', startDate: '2024-01-01T00:00:00.000Z' }),
      tl({ id: 'tie-y', title: 'Y', startDate: '2024-01-01T00:00:00.000Z' }),
    ])
    expect(out.map((t) => t.id)).toEqual(['tie-y', 'tie-z', 'old', 'none-a', 'none-b'])
  })
})
