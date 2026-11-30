import { describe, expect, it } from 'vitest'
import { describeCache } from './describeCache'
import type { ReadmeCache } from '../../../content/readme/cache'

const ok: ReadmeCache = {
  slug: 's', status: 'ok', fetchedAt: '2026-11-12T08:30:00.000Z', html: 'x'.repeat(2048), textLength: 900,
  source: { owner: 'octo', repo: 'demo', ref: 'main', path: 'README.md', htmlUrl: 'https://github.com/octo/demo' },
}

describe('describeCache', () => {
  it('says it is checking while the cache loads, and that there is none when there is no file', () => {
    expect(describeCache(undefined).text).toMatch(/Checking/)
    expect(describeCache(null)).toEqual({ tone: 'info', text: 'No cached copy yet. Run "npm run readmes" to fetch it.' })
  })

  it('reports an ok README with the repository, fetch date, size and amount of text', () => {
    expect(describeCache(ok)).toEqual({
      tone: 'ok',
      text: 'Cached: ok · octo/demo · fetched 12 Nov 2026 · 2.0 kB of HTML, 900 characters of text.',
    })
  })

  it('warns when the README is too short to be shown', () => {
    const d = describeCache({ ...ok, textLength: 13 })
    expect(d.tone).toBe('warn')
    expect(d.text).toContain('Too short to show (under 200 characters)')
  })

  it('explains not-found, including a private repository', () => {
    const d = describeCache({ ...ok, status: 'not-found', html: undefined })
    expect(d.tone).toBe('warn')
    expect(d.text).toBe('GitHub has no README at octo/demo (or the repository is private), so the page shows none.')
  })

  it('explains too-large', () => {
    expect(describeCache({ ...ok, status: 'too-large', html: null }).text).toContain('over the size limit')
  })

  it.each([
    ['disabled', 'switched off'],
    ['profile', 'account page'],
    ['file', 'one file'],
    ['not-github', 'not a GitHub repository'],
    ['not-markdown', 'not a markdown file'],
  ])('skipped (%s) says why', (reason, words) => {
    const d = describeCache({ slug: 's', status: 'skipped', reason, source: null })
    expect(d.tone).toBe('info')
    expect(d.text).toContain(words)
  })
})
