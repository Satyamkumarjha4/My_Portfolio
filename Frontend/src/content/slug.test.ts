import { describe, expect, it } from 'vitest'
import { SLUG_MAX, SLUG_PATTERN, slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it.each([
    ['Binge+ – Movie & Web Series Explorer', 'binge-plus-movie-and-web-series-explorer'],
    ['Car Price Prediction Web App', 'car-price-prediction-web-app'],
    ['Tic-Tac-Toe Game with AI', 'tic-tac-toe-game-with-ai'],
    ['Movie Buddy – Recommendation Engine', 'movie-buddy-recommendation-engine'],
    ['  --Hello,   World!!  ', 'hello-world'],
    ['Café Ünïcode Dé', 'cafe-unicode-de'],
    ['C++ & C#', 'c-plus-plus-and-c'],
  ])('%s -> %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })

  it('returns an empty string when nothing usable is left', () => {
    expect(slugify('!!! ???')).toBe('')
  })

  it('cuts at a dash so no word is split, within the limit', () => {
    const slug = slugify('word '.repeat(30))
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX)
    expect(slug.endsWith('-')).toBe(false)
    expect(slug).toBe(Array(12).fill('word').join('-')) // 12 words = 59 characters
    expect(slugify('x'.repeat(100))).toHaveLength(SLUG_MAX)
  })

  it('always produces something the schema accepts (when long enough)', () => {
    for (const title of ['Binge+ – Movie & Web Series Explorer', 'A  b  c  d', 'Ünï']) {
      const slug = slugify(title)
      if (slug.length >= 3) expect(SLUG_PATTERN.test(slug)).toBe(true)
    }
  })
})

describe('uniqueSlug', () => {
  it('keeps a free slug and adds -2, -3 on collisions', () => {
    expect(uniqueSlug('movie', [])).toBe('movie')
    expect(uniqueSlug('movie', ['movie'])).toBe('movie-2')
    expect(uniqueSlug('movie', ['movie', 'movie-2'])).toBe('movie-3')
  })

  it('stays within the length limit when adding a suffix', () => {
    const long = 'a'.repeat(SLUG_MAX)
    const out = uniqueSlug(long, [long])
    expect(out).toHaveLength(SLUG_MAX)
    expect(out.endsWith('-2')).toBe(true)
  })

  it('falls back to "project" for an empty base', () => {
    expect(uniqueSlug('', [])).toBe('project')
    expect(uniqueSlug('', ['project'])).toBe('project-2')
  })
})
