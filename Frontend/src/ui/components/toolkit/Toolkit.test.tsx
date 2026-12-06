import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import Toolkit from './Toolkit'
import { LINE_CONTENT, TOOLKIT } from '../line/data'
import { LINE_CATEGORIES, skillResults } from '../../../content/line'
import { CATEGORY_LABEL } from '../line/query'
import { emptyNote, resultsNote } from './notes'

let location = { search: '', hash: '' }
const Probe = () => {
  location = useLocation()
  return null
}

const renderToolkit = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <Toolkit />
      <Probe />
    </MemoryRouter>,
  )

const toolkit = () => document.getElementById('toolkit') as HTMLElement
const esc = (name: string) => name.replace(/[.+/]/g, '\\$&')
const skill = (name: string) => within(toolkit()).getByRole('button', { name: new RegExp(`^${esc(name)}\\s*\\d+\\s*stops?$`) })
const results = skillResults(LINE_CONTENT)
const blocks = () => within(screen.getByRole('list', { name: /^Where I used/ })).queryAllByRole('link')
const chip = (label: string) => within(screen.getByRole('group', { name: 'Filter these stops' })).getByRole('button', { name: new RegExp(`^${label}\\s*\\d`) })
const note = () => screen.getByText(/ shown, newest first$/)

beforeEach(() => vi.mocked(window.scrollTo).mockClear())

describe('My toolkit: the grid', () => {
  it('lists the groups in the order of the content, with "Also familiar" as plain text', () => {
    renderToolkit()
    expect(screen.getByRole('heading', { level: 2, name: 'My toolkit' })).toBeInTheDocument()
    const groups = TOOLKIT.filter((g) => g.name !== 'Also familiar')
    expect(within(toolkit()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(groups.map((g) => g.name))
    const also = TOOLKIT.find((g) => g.name === 'Also familiar')!
    for (const name of also.skills) expect(toolkit()).toHaveTextContent(name)
  })

  it('counts, for each skill, the stops its results list (each case file of a company apart)', () => {
    renderToolkit()
    for (const name of ['LangGraph', 'Python']) {
      const n = results(name).length
      expect(n).toBeGreaterThan(0)
      expect(skill(name)).toHaveTextContent(`${name} ${n} stops`)
    }
  })
})

describe('My toolkit: the split view', () => {
  it('opens on a skill: the heading counts its stops and takes focus; the page glides to the toolkit; the URL stays', async () => {
    // Less motion: the glide is a jump, so the test sees it.
    const matchMedia = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia
    renderToolkit()
    await userEvent.click(skill('Python'))
    const n = results('Python').length
    const heading = screen.getByRole('heading', { level: 3, name: `${n} stops where I used Python` })
    expect(heading).toHaveFocus()
    expect(skill('Python')).toHaveAttribute('aria-pressed', 'true')
    expect(toolkit()).toHaveAttribute('data-split')
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenCalled()
    expect(location.search).toBe('')
    window.matchMedia = matchMedia
  })

  it('shows the highlights first, newest first; Everything shows them all', async () => {
    renderToolkit()
    await userEvent.click(skill('Python'))
    const all = results('Python')
    const majors = all.filter((r) => r.major)
    expect(screen.getByRole('button', { name: 'Highlights' })).toHaveAttribute('aria-pressed', 'true')
    expect(blocks().map((a) => a.getAttribute('href'))).toEqual(majors.map((r) => r.path))
    expect(note()).toHaveTextContent(resultsNote([], false, majors.length))
    await userEvent.click(screen.getByRole('button', { name: 'Everything' }))
    expect(blocks().map((a) => a.getAttribute('href'))).toEqual(all.map((r) => r.path))
    expect(note()).toHaveTextContent(`everything · ${all.length} shown, newest first`)
  })

  it('each block shows the tag, the name and the dates, and opens its case file', async () => {
    renderToolkit()
    await userEvent.click(skill('LangGraph'))
    await userEvent.click(screen.getByRole('button', { name: 'Everything' }))
    const first = results('LangGraph')[0]
    const link = blocks()[0]
    expect(link).toHaveTextContent(first.tag)
    expect(link).toHaveTextContent(first.title)
    expect(link).toHaveTextContent(first.when)
    expect(link).toHaveAttribute('href', first.path)
    // A company is listed as its case files, with the company in the tag.
    expect(blocks().some((a) => /^WORK · /.test(a.textContent ?? '') && /^\/work\/[^/]+\/[^/]+$/.test(a.getAttribute('href') ?? ''))).toBe(true)
  })

  it('filters by category: counts for this skill, 0 is disabled, several at once, All clears them', async () => {
    renderToolkit()
    await userEvent.click(skill('Python'))
    await userEvent.click(screen.getByRole('button', { name: 'Everything' }))
    const all = results('Python')
    const count = (c: (typeof LINE_CATEGORIES)[number]) => all.filter((r) => r.category === c).length
    expect(chip('All')).toHaveTextContent(`All${all.length}`)
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true')
    for (const c of LINE_CATEGORIES) {
      expect(chip(CATEGORY_LABEL[c])).toHaveTextContent(`${CATEGORY_LABEL[c]}${count(c)}`)
      if (count(c) === 0) expect(chip(CATEGORY_LABEL[c])).toBeDisabled()
    }
    const used = LINE_CATEGORIES.filter((c) => count(c) > 0)
    expect(used.length).toBeGreaterThan(1)
    await userEvent.click(chip(CATEGORY_LABEL[used[0]]))
    expect(chip('All')).toHaveAttribute('aria-pressed', 'false')
    expect(blocks()).toHaveLength(count(used[0]))
    await userEvent.click(chip(CATEGORY_LABEL[used[1]]))
    expect(blocks()).toHaveLength(count(used[0]) + count(used[1]))
    expect(note()).toHaveTextContent(resultsNote([used[0], used[1]], true, count(used[0]) + count(used[1])))
    await userEvent.click(chip('All'))
    expect(blocks()).toHaveLength(all.length)
  })

  it('filters and Highlights/Everything combine; an empty list says what to do', async () => {
    renderToolkit()
    await userEvent.click(skill('Python'))
    const all = results('Python')
    // A category with Python but no highlights in it, if there is one; else the check is the combination.
    const none = LINE_CATEGORIES.find((x) => all.some((r) => r.category === x) && !all.some((r) => r.category === x && r.major))
    const pick = none ?? LINE_CATEGORIES.find((x) => all.some((r) => r.category === x))!
    await userEvent.click(chip(CATEGORY_LABEL[pick]))
    const highlights = all.filter((r) => r.category === pick && r.major)
    expect(blocks()).toHaveLength(highlights.length)
    if (highlights.length === 0) {
      const inPick = all.filter((r) => r.category === pick).length
      expect(screen.getByRole('list', { name: /^Where I used/ })).toHaveTextContent(emptyNote('Python', [pick], false, inPick))
      expect(emptyNote('Python', [pick], false, inPick)).toContain(`Switch to Everything to see all ${inPick}.`)
    }
    await userEvent.click(screen.getByRole('button', { name: 'Everything' }))
    expect(blocks()).toHaveLength(all.filter((r) => r.category === pick).length)
    expect(emptyNote('X', [], true, 0)).toBe('None of the highlights use X. Pick another filter.')
  })

  it('another skill resets the filters and Highlights', async () => {
    renderToolkit()
    await userEvent.click(skill('Python'))
    await userEvent.click(screen.getByRole('button', { name: 'Everything' }))
    const used = LINE_CATEGORIES.find((c) => results('Python').some((r) => r.category === c))!
    await userEvent.click(chip(CATEGORY_LABEL[used]))
    await userEvent.click(skill('LangGraph'))
    expect(screen.getByRole('heading', { level: 3, name: /where I used LangGraph$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Highlights' })).toHaveAttribute('aria-pressed', 'true')
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true')
    expect(skill('Python')).toHaveAttribute('aria-pressed', 'false')
  })

  it.each([
    ['the Close button', async () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
    ['the same skill again', async () => userEvent.click(skill('Python'))],
    ['Escape', async () => userEvent.keyboard('{Escape}')],
  ])('closes with %s, and focus goes back to the skill', async (_, act) => {
    renderToolkit()
    await userEvent.click(skill('Python'))
    await act()
    expect(toolkit()).not.toHaveAttribute('data-split')
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    expect(skill('Python')).toHaveFocus()
    expect(skill('Python')).toHaveAttribute('aria-pressed', 'false')
  })

  it('announces what the list holds, politely', async () => {
    renderToolkit()
    await userEvent.click(skill('Python'))
    const live = toolkit().querySelector('[aria-live="polite"]')
    const majors = results('Python').filter((r) => r.major).length
    expect(live).toHaveTextContent(`${results('Python').length} stops where I used Python. ${majors} shown.`)
  })
})
