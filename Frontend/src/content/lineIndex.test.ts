import path from 'node:path'
import { describe, expect, it } from 'vitest'
import index from 'virtual:line-index'
import { toLineIndex, type FullContent } from './lineIndex'
import { buildLine, LINE_CATEGORIES, type LineOptions } from './line'
import type { Achievement, Project, TimelineItem, Work } from './schema'
import projectsJson from './projects.json'
import workJson from './work.json'
import timelineJson from './timeline.json'
import achievementsJson from './achievements.json'
import { site } from '../config/site'
import { readLineIndex } from '../../scripts/line-index.mjs'

const full: FullContent = {
  projects: projectsJson as unknown as Project[],
  work: workJson as unknown as Work[],
  timeline: timelineJson as unknown as TimelineItem[],
  achievements: achievementsJson as unknown as Achievement[],
}

describe("the home page's copy of the content (virtual:line-index)", () => {
  it('is what the build makes from the JSON files', () => {
    expect(index).toEqual(toLineIndex(full))
    expect(readLineIndex(path.resolve(import.meta.dirname))).toEqual(index)
  })

  it.each<LineOptions>([
    {},
    { detail: 'everything' },
    { filter: ['proj', 'hack'] },
    { skill: 'LangGraph' },
    { skill: 'DuckDB', filter: ['career'] },
    ...LINE_CATEGORIES.map((c) => ({ filter: [c] })),
  ])('draws the same line as the full content: %j', (options) => {
    expect(buildLine({ ...index, site }, options)).toEqual(buildLine({ ...full, site }, options))
  })

  it('leaves out the case-file text: no descriptions, approaches, stacks, learnings or links', () => {
    const json = JSON.stringify(index)
    for (const key of ['description', 'approach', 'problem', 'architecture', 'stackDetails', 'screenshots', 'learned', 'decisions', 'topics', 'flow', 'links', 'overview', 'facts', 'credentialUrl']) {
      expect(json, key).not.toContain(`"${key}":`)
    }
    expect(json.length).toBeLessThan(JSON.stringify(full).length / 4)
  })
})
