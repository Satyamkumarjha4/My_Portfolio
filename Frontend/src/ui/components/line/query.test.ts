import { describe, expect, it } from 'vitest'
import { filterNote, lineSearch, parseLineQuery, toggleCategory, type LineQuery } from './query'

const q = (o: Partial<LineQuery> = {}): LineQuery => ({ show: [], skill: null, everything: false, ...o })

describe('the line query in the URL', () => {
  it('reads categories, skill and view', () => {
    expect(parseLineQuery('?show=projects,hackathons&skill=LangGraph&view=all')).toEqual(q({ show: ['proj', 'hack'], skill: 'LangGraph', everything: true }))
    expect(parseLineQuery('')).toEqual(q())
  })

  it('ignores unknown words, case and repeats, and keeps the categories in line order', () => {
    expect(parseLineQuery('?show=Hackathons,nope,,career,hackathons').show).toEqual(['career', 'hack'])
    expect(parseLineQuery('?view=everything').everything).toBe(false)
    expect(parseLineQuery('?skill=%20%20').skill).toBeNull()
    expect(parseLineQuery(`?skill=${'x'.repeat(200)}`).skill).toHaveLength(60)
  })

  it('reads every category at once as no filter', () => {
    expect(parseLineQuery('?show=career,education,projects,hackathons,certifications').show).toEqual([])
  })

  it.each([
    q(),
    q({ show: ['proj', 'hack'] }),
    q({ skill: 'Tailwind CSS' }),
    q({ skill: 'C++ & co', everything: true }),
    q({ show: ['career', 'edu', 'cert'], skill: 'Node.js', everything: true }),
  ])('writes what it reads (%j)', (query) => {
    expect(parseLineQuery(lineSearch('', query))).toEqual(query)
  })

  it('writes readable URLs and keeps other parameters', () => {
    expect(lineSearch('', q({ show: ['proj', 'hack'], skill: 'LangGraph', everything: true }))).toBe('?show=projects,hackathons&skill=LangGraph&view=all')
    expect(lineSearch('?utm=x&show=career', q({ show: ['edu'] }))).toBe('?utm=x&show=education')
    expect(lineSearch('?show=career', q())).toBe('')
  })

  it('toggles a category, and picking all of them is All', () => {
    expect(toggleCategory([], 'hack')).toEqual(['hack'])
    expect(toggleCategory(['hack'], 'proj')).toEqual(['proj', 'hack'])
    expect(toggleCategory(['proj', 'hack'], 'proj')).toEqual(['hack'])
    expect(toggleCategory(['career', 'edu', 'proj', 'hack'], 'cert')).toEqual([])
  })

  it('says what the line shows', () => {
    expect(filterNote(q())).toBe('Showing highlights. Pick a filter or “Everything” to see more.')
    expect(filterNote(q({ everything: true }))).toBe('Showing everything.')
    expect(filterNote(q({ show: ['cert'] }))).toBe('Showing everything in certifications. The main line and “Now” always stay.')
    expect(filterNote(q({ skill: 'Python' }))).toBe('Showing every stop where I used Python.')
  })
})
