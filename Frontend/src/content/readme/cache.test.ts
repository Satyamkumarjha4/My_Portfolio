import { describe, expect, it } from 'vitest'
import { MIN_README_TEXT, readmeView, type ReadmeCache } from './cache'

const ok: ReadmeCache = {
  slug: 's', status: 'ok', html: '<p>x</p>', textLength: 500,
  source: { owner: 'o', repo: 'r', ref: 'main', path: 'README.md', htmlUrl: 'https://github.com/o/r/blob/main/README.md' },
}

describe('readmeView', () => {
  it('shows a README with enough text', () => {
    expect(readmeView(ok)).toBe('show')
    expect(readmeView({ ...ok, textLength: MIN_README_TEXT })).toBe('show')
  })

  it('hides a README with less than 200 characters of text (the empty "# AI_Projects" case)', () => {
    expect(readmeView({ ...ok, textLength: MIN_README_TEXT - 1 })).toBe('hidden')
    expect(readmeView({ ...ok, textLength: 0 })).toBe('hidden')
    expect(readmeView({ ...ok, textLength: undefined })).toBe('hidden')
    expect(MIN_README_TEXT).toBe(200)
  })

  it('hides everything that is not a README to show: not found, skipped, no html, no cache at all', () => {
    expect(readmeView({ ...ok, status: 'not-found', html: undefined })).toBe('hidden')
    expect(readmeView({ ...ok, status: 'skipped', reason: 'disabled', source: null, html: undefined })).toBe('hidden')
    expect(readmeView({ ...ok, html: null })).toBe('hidden')
    expect(readmeView(null)).toBe('hidden')
    expect(readmeView(undefined)).toBe('hidden')
  })

  it('says too-large only when there is a link to read it on GitHub', () => {
    expect(readmeView({ ...ok, status: 'too-large', html: null, textLength: 0 })).toBe('too-large')
    expect(readmeView({ ...ok, status: 'too-large', html: null, source: { owner: 'o', repo: 'r' } })).toBe('hidden')
  })
})
