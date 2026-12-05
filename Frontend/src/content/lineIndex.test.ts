import path from 'node:path'
import { describe, expect, it } from 'vitest'
import index from 'virtual:line-index'
import { toLineIndex, toolkitGroups, type FullContent } from './lineIndex'
import { buildLine, LINE_CATEGORIES, skillUsage, type LineOptions } from './line'
import type { Achievement, Project, TechStack, TimelineItem, Work } from './schema'
import projectsJson from './projects.json'
import workJson from './work.json'
import timelineJson from './timeline.json'
import achievementsJson from './achievements.json'
import techStacksJson from './techStacks.json'
import { site } from '../config/site'
import { readLineIndex } from '../../scripts/line-index.mjs'

const full: FullContent = {
  projects: projectsJson as unknown as Project[],
  work: workJson as unknown as Work[],
  timeline: timelineJson as unknown as TimelineItem[],
  achievements: achievementsJson as unknown as Achievement[],
  techStacks: techStacksJson as TechStack[],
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

  it('counts the uses of a skill the same way as the full content', () => {
    const fromIndex = skillUsage({ ...index, site })
    const fromFull = skillUsage({ ...full, site })
    for (const skill of techStacksJson.map((t) => t.name)) expect(fromIndex(skill), skill).toBe(fromFull(skill))
  })
})

describe('the toolkit groups', () => {
  it('keeps the groups in the order the content first names them, and the skills in their order', () => {
    const groups = toolkitGroups([
      { name: 'B2', category: 'B', order: 2 },
      { name: 'A1', category: 'A', order: 1 },
      { name: 'B1', category: 'B', order: 1 },
    ])
    expect(groups).toEqual([
      { name: 'B', skills: ['B1', 'B2'] },
      { name: 'A', skills: ['A1'] },
    ])
  })

  it('counts a skill on every entry that uses it, in any spelling', () => {
    const uses = skillUsage({ ...full, site })
    expect(uses('LangGraph')).toBeGreaterThan(0)
    expect(uses('langgraph')).toBe(uses('LangGraph'))
    expect(uses('COBOL')).toBe(0)
    // As many as the line shows for that skill (Now aside).
    const line = buildLine({ ...full, site }, { skill: 'LangGraph' })
    expect(uses('LangGraph')).toBe(line.rows.filter((r) => (r.type === 'stop' || r.type === 'branch') && r.card.source !== 'now').length)
  })
})
