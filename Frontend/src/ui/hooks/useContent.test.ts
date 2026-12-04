import { describe, expect, it } from 'vitest'
import { useContent } from './useContent'
import { sortAchievements, sortProjects, sortTechStacks, sortTimeline } from '../../content/sort'
import projects from '../../content/projects.json'
import techStacks from '../../content/techStacks.json'
import timeline from '../../content/timeline.json'
import achievements from '../../content/achievements.json'

describe('useContent', () => {
  it('returns every record of each content file', () => {
    expect(useContent('projects')).toHaveLength(projects.length)
    expect(useContent('techStacks')).toHaveLength(techStacks.length)
    expect(useContent('timeline')).toHaveLength(timeline.length)
    expect(useContent('achievements')).toHaveLength(achievements.length)
  })

  it('returns the data already sorted by the content sort rules', () => {
    const ids = (xs: { id: string }[]) => xs.map((x) => x.id)
    expect(ids(useContent('projects'))).toEqual(ids(sortProjects(useContent('projects'))))
    expect(ids(useContent('techStacks'))).toEqual(ids(sortTechStacks(useContent('techStacks'))))
    expect(ids(useContent('timeline'))).toEqual(ids(sortTimeline(useContent('timeline'))))
    expect(ids(useContent('achievements'))).toEqual(ids(sortAchievements(useContent('achievements'))))
  })

  it('is synchronous and returns a stable array between calls', () => {
    expect(useContent('projects')).toBe(useContent('projects'))
  })
})

describe('the projects', () => {
  it('every project has a distinct slug', () => {
    const list = useContent('projects')
    expect(new Set(list.map((p) => p.slug)).size).toBe(list.length)
  })
})
