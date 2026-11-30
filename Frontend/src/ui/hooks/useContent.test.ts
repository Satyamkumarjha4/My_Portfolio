import { describe, expect, it } from 'vitest'
import { useContent, useProject } from './useContent'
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

describe('useProject', () => {
  const list = useContent('projects')

  it('finds a project by slug, with its neighbours in list order', () => {
    const middle = useProject(list[1].slug)
    expect(middle.project).toBe(list[1])
    expect(middle.prev).toBe(list[0])
    expect(middle.next).toBe(list[2])
  })

  it('has no prev for the first project and no next for the last (no wrap-around)', () => {
    expect(useProject(list[0].slug).prev).toBeNull()
    expect(useProject(list[0].slug).next).toBe(list[1])
    expect(useProject(list[list.length - 1].slug).next).toBeNull()
  })

  it('returns nothing for an unknown or missing slug', () => {
    expect(useProject('unknown')).toEqual({ project: undefined, prev: null, next: null })
    expect(useProject(undefined)).toEqual({ project: undefined, prev: null, next: null })
  })

  it('every project has a distinct slug', () => {
    expect(new Set(list.map((p) => p.slug)).size).toBe(list.length)
  })
})
