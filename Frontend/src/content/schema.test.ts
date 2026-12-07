import { describe, expect, it } from 'vitest'
import siteJson from './site.json'
import projectsJson from './projects.json'
import timelineJson from './timeline.json'
import { contentSchemas, isPlaceholder, PLACEHOLDER_MESSAGE } from './schema'

// A copy of the real home page record, changed by `change`; the problems the schema finds, by path.
type Rec = Record<string, unknown> & { terminus: Record<string, unknown>; footer: Record<string, unknown> }
const siteProblems = (change: (s: Rec) => void) => {
  const site = structuredClone(siteJson[0]) as unknown as Rec
  change(site)
  const parsed = contentSchemas.site.element.safeParse(site)
  return parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
}

const PLACEHOLDERS = ['.', '..', '...', '…', '-', '--', '—', '–', '·', '_', '/', '*', ' ', '   ', '\t', ' . ', '. .']

describe('placeholders: text with no letter or digit in it', () => {
  it.each(PLACEHOLDERS)('%j is one', (v) => expect(isPlaceholder(v)).toBe(true))
  it.each(['a', 'C++', '#1', 'Q3', '2026', 'Ünïcödé', 'नमस्ते', 'A.', '— Satyam'])('%j is not', (v) => expect(isPlaceholder(v)).toBe(false))
  it('an empty value is not one: it is just empty', () => expect(isPlaceholder('')).toBe(false))
})

describe('the schema refuses a placeholder in every text field, required or optional', () => {
  it.each(PLACEHOLDERS)('a required field (the terminus headline): %j', (v) => {
    expect(siteProblems((s) => (s.terminus.headline = v))).toEqual([`terminus.headline: ${PLACEHOLDER_MESSAGE}`])
  })

  it.each(PLACEHOLDERS)('an optional field (the colophon credit): %j', (v) => {
    expect(siteProblems((s) => (s.footer.credit = v))).toEqual([`footer.credit: ${PLACEHOLDER_MESSAGE}`])
  })

  it('an item of a list of text (the terminus’s “What I work on”)', () => {
    expect(siteProblems((s) => (s.terminus.workOn = ['Real point', '.']))).toEqual([`terminus.workOn.1: ${PLACEHOLDER_MESSAGE}`])
  })

  it('in other files: a project’s summary, a timeline stop’s remarks', () => {
    const project = { ...projectsJson[0], summary: '-' }
    const p = contentSchemas.projects.element.safeParse(project)
    expect(p.success ? [] : p.error.issues.map((i) => i.message)).toEqual([PLACEHOLDER_MESSAGE])
    const stop = { ...timelineJson[0], remarks: '…' }
    const t = contentSchemas.timeline.element.safeParse(stop)
    expect(t.success ? [] : t.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([`remarks: ${PLACEHOLDER_MESSAGE}`])
  })

  it('a required field left empty is "Required" (too small), not a placeholder', () => {
    expect(siteProblems((s) => (s.terminus.headline = ''))).toEqual([expect.stringMatching(/^terminus\.headline: Too small/)])
  })

  it('accepts optional fields left empty (absent), one or both', () => {
    expect(siteProblems((s) => (s.footer = {}))).toEqual([])
    expect(siteProblems((s) => (s.footer = { credit: 'Built by Satyam' }))).toEqual([])
    expect(siteProblems((s) => (s.footer = { stack: 'React, Vite' }))).toEqual([])
  })

  it('still trims real text, and real text with punctuation is fine', () => {
    const site = { ...structuredClone(siteJson[0]), footer: { credit: '  Built by Satyam.  ', stack: 'React · Vite — JSON' } }
    const parsed = contentSchemas.site.element.parse(site)
    expect(parsed.footer).toEqual({ credit: 'Built by Satyam.', stack: 'React · Vite — JSON' })
  })
})

describe('the content in the repo', () => {
  it('has no placeholder anywhere', () => {
    for (const [name, schema] of Object.entries(contentSchemas)) {
      const data = { site: siteJson, projects: projectsJson, timeline: timelineJson }[name as 'site']
      if (data) expect(schema.safeParse(data).success, name).toBe(true)
    }
  })
})
