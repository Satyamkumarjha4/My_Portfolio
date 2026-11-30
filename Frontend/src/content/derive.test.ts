import { describe, expect, it } from 'vitest'
import { deriveStartDate, SUMMARY_MAX, summaryOf, truncateAtWord } from './derive'

describe('deriveStartDate', () => {
  it('uses the first year in the label', () => {
    expect(deriveStartDate('2023 - Present')).toBe('2023-01-01T00:00:00.000Z')
    expect(deriveStartDate('Summer')).toBeNull()
  })
})

describe('truncateAtWord', () => {
  it('leaves short text alone and collapses whitespace', () => {
    expect(truncateAtWord('Short   text\n here.')).toBe('Short text here.')
  })

  it('cuts at a word boundary, never above the limit, and adds an ellipsis', () => {
    const text = 'word '.repeat(80)
    const out = truncateAtWord(text)
    expect(out.length).toBeLessThanOrEqual(SUMMARY_MAX)
    expect(out.endsWith('…')).toBe(true)
    expect(out.slice(0, -1).split(' ').every((w) => w === 'word')).toBe(true)
  })

  it('does not leave trailing punctuation before the ellipsis', () => {
    const out = truncateAtWord(`${'a'.repeat(150)}, ${'b'.repeat(40)}`)
    expect(out).toBe(`${'a'.repeat(150)}…`)
  })

  it('cuts a single long word at the limit', () => {
    expect(truncateAtWord('x'.repeat(500))).toHaveLength(SUMMARY_MAX)
  })

  it('handles text of exactly the limit', () => {
    expect(truncateAtWord('x '.repeat(80).trim())).toHaveLength(159)
    expect(truncateAtWord('y'.repeat(SUMMARY_MAX))).toBe('y'.repeat(SUMMARY_MAX))
  })
})

describe('summaryOf', () => {
  it('prefers the summary and falls back to the description', () => {
    expect(summaryOf({ summary: 'Mine', description: 'Long description' })).toBe('Mine')
    expect(summaryOf({ description: 'Long description' })).toBe('Long description')
    expect(summaryOf({ summary: '  ', description: 'Long description' })).toBe('Long description')
  })

  it('truncates the description to 160 characters for the fallback', () => {
    expect(summaryOf({ description: 'word '.repeat(100) }).length).toBeLessThanOrEqual(SUMMARY_MAX)
  })
})
