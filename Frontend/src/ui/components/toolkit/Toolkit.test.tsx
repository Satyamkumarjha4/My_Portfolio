import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate, type NavigateFunction } from 'react-router-dom'
import Toolkit from './Toolkit'
import LineSection from '../line/LineSection'
import { LINE_CONTENT, TOOLKIT } from '../line/data'
import { skillStops } from '../../../content/line'
import { parseToolkitQuery, toolkitSearch } from './query'

let location = { search: '', hash: '' }
let navigate: NavigateFunction = () => undefined
const Probe = () => {
  location = useLocation()
  navigate = useNavigate()
  return null
}

const renderPage = (url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <LineSection />
      <Toolkit />
      <Probe />
    </MemoryRouter>,
  )

const toolkit = () => document.getElementById('toolkit') as HTMLElement
const esc = (name: string) => name.replace(/[.+/]/g, '\\$&')
const skill = (name: string) => within(toolkit()).getByRole('button', { name: new RegExp(`^${esc(name)}\\s*\\d+\\s*stops?$`) })
const results = () => toolkit().querySelector('[data-tk-results]') as HTMLElement | null
const params = () => new URLSearchParams(location.search)
const live = () => toolkit().querySelector('[aria-live="polite"]') as HTMLElement
const python = skillStops(LINE_CONTENT, 'Python')
const pythonMajor = python.filter((s) => s.major)

const animate = vi.fn()
beforeEach(() => {
  animate.mockClear()
  Element.prototype.animate = animate as unknown as Element['animate']
})
afterEach(() => {
  delete (Element.prototype as Partial<Element>).animate
})

describe('My toolkit: the grid', () => {
  it('lists the groups in the order of the content, with "Also familiar" as plain text', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 2, name: 'My toolkit' })).toBeInTheDocument()
    const groups = TOOLKIT.filter((g) => g.name !== 'Also familiar')
    expect(within(toolkit()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(groups.map((g) => g.name))
    const also = TOOLKIT.find((g) => g.name === 'Also familiar')!
    for (const name of also.skills) {
      expect(within(toolkit()).queryByRole('button', { name: new RegExp(`^${esc(name)}(\\s|$)`) })).not.toBeInTheDocument()
      expect(toolkit()).toHaveTextContent(name)
    }
    expect(toolkit().querySelector('[data-view]')).toHaveAttribute('data-view', 'grid')
    expect(screen.queryByRole('button', { name: /Close/ })).not.toBeInTheDocument()
  })

  it('shows how many stops used each skill (work case files count one by one)', () => {
    renderPage()
    expect(skill('Python')).toHaveTextContent(`Python ${python.length} stops`)
    expect(skill('LangGraph')).toHaveTextContent(`LangGraph ${skillStops(LINE_CONTENT, 'LangGraph').length} stops`)
  })
})

describe('My toolkit: the split view', () => {
  it('opens on a skill: the URL, the pressed chip, the heading (focused), the live region', async () => {
    renderPage()
    await userEvent.click(skill('Python'))
    expect(params().get('tk')).toBe('Python')
    expect(params().get('tkview')).toBeNull()
    expect(location.hash).toBe('#toolkit')
    expect(skill('Python')).toHaveAttribute('aria-pressed', 'true')
    expect(toolkit().querySelector('[data-view]')).toHaveAttribute('data-view', 'split')
    const heading = within(results()!).getByRole('heading', { level: 3 })
    expect(heading).toHaveTextContent(`${pythonMajor.length} stops where I used Python`)
    expect(document.activeElement).toBe(heading)
    expect(live()).toHaveTextContent(`${pythonMajor.length} stops where I used Python.`)
  })

  it('lists the stops newest first, each opening its case file; Highlights by default, then Everything', async () => {
    renderPage('/?tk=Python')
    const blocks = () => within(results()!).getAllByRole('link')
    expect(within(results()!).getByRole('button', { name: 'Highlights' })).toHaveAttribute('aria-pressed', 'true')
    expect(blocks()).toHaveLength(pythonMajor.length)
    expect(blocks().map((b) => b.querySelector('.font-bold')?.textContent)).toEqual(pythonMajor.map((s) => s.title))
    // A work case file is its own stop, with the company in its tag, and opens /work/:company/:file.
    const work = pythonMajor.find((s) => s.file)!
    const block = blocks().find((b) => b.textContent?.includes(work.title))!
    expect(block).toHaveTextContent(work.tag)
    expect(work.tag).toMatch(/^WORK · [A-Z]/)
    expect(block).toHaveAttribute('href', `/work/${work.ref}/${work.file}`)
    expect(block).toHaveTextContent(work.when)

    await userEvent.click(within(results()!).getByRole('button', { name: 'Everything' }))
    expect(params().get('tkview')).toBe('all')
    expect(blocks()).toHaveLength(python.length)
    expect(live()).toHaveTextContent(`${python.length} stops where I used Python.`)
    // Each stop shows its type, its name and its dates.
    const project = python.find((s) => s.source === 'project' && s.when.includes('now'))!
    expect(blocks().find((b) => b.textContent?.includes(project.title))).toHaveTextContent(`${project.tag}${project.title}${project.when}`)
  })

  it('offers Everything when none of the highlights used the skill', async () => {
    const quiet = TOOLKIT.flatMap((g) => g.skills).find((s) => {
      const all = skillStops(LINE_CONTENT, s)
      return all.length > 0 && all.every((x) => !x.major)
    })!
    renderPage(`/?tk=${encodeURIComponent(quiet)}`)
    expect(results()).toHaveTextContent(`None of the highlights used ${quiet}.`)
    await userEvent.click(within(results()!).getByRole('button', { name: /^Show everything/ }))
    expect(params().get('tkview')).toBe('all')
    expect(within(results()!).getAllByRole('link').length).toBeGreaterThan(0)
  })

  it('switches skills in place, keeping Highlights or Everything, with a quick crossfade', async () => {
    renderPage('/?tk=Python&tkview=all')
    animate.mockClear()
    await userEvent.click(skill('LangGraph'))
    expect(params().get('tk')).toBe('LangGraph')
    expect(params().get('tkview')).toBe('all')
    expect(within(results()!).getByRole('heading', { level: 3 })).toHaveTextContent(`where I used LangGraph`)
    expect(skill('Python')).toHaveAttribute('aria-pressed', 'false')
    // Focus stays on the chip picked.
    expect(document.activeElement).toBe(skill('LangGraph'))
    expect(animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], expect.objectContaining({ duration: 180 }))
  })

  it.each([
    ['"× Close"', async () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
    ['the same skill again', async () => userEvent.click(skill('Python'))],
    ['Escape', async () => userEvent.keyboard('{Escape}')],
  ])('closes with %s, back to the grid, focus on the chip', async (_name, act) => {
    renderPage()
    await userEvent.click(skill('Python'))
    expect(results()).not.toBeNull()
    await act()
    expect(params().get('tk')).toBeNull()
    expect(results()).toBeNull()
    expect(toolkit().querySelector('[data-view]')).toHaveAttribute('data-view', 'grid')
    expect(document.activeElement).toBe(skill('Python'))
  })

  it('steps back and forward through the history', async () => {
    renderPage()
    await userEvent.click(skill('Python'))
    await userEvent.click(skill('React'))
    act(() => navigate(-1))
    expect(params().get('tk')).toBe('Python')
    act(() => navigate(-1))
    expect(results()).toBeNull()
    act(() => navigate(1))
    expect(within(results()!).getByRole('heading', { level: 3 })).toHaveTextContent('where I used Python')
  })

  it('glides between the grid and the split view (FLIP: transforms and opacity), and does not for reduced motion', async () => {
    // Where the chips are: further right in the grid than in the split view's list.
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const x = this instanceof HTMLElement && this.dataset.flip ? (document.querySelector('[data-view="split"]') ? 10 : 300) : 0
      return { left: x, top: 0, right: x + 50, bottom: 40, width: 50, height: 40, x, y: 0, toJSON: () => ({}) } as DOMRect
    })
    try {
      renderPage()
      await userEvent.click(skill('Python'))
      const moves = animate.mock.calls.filter(([frames]) => String(frames[0].transform).startsWith('translate('))
      expect(moves.length).toBeGreaterThan(10)
      expect(moves[0][0]).toEqual([{ transform: 'translate(290px, 0px)' }, { transform: 'none' }])
      expect(moves[0][1]).toEqual(expect.objectContaining({ duration: 350 }))
      // The results come in from the right.
      expect(animate).toHaveBeenCalledWith([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], expect.objectContaining({ duration: 350 }))
      for (const [frames] of animate.mock.calls) for (const f of frames) expect(Object.keys(f).every((k) => k === 'transform' || k === 'opacity')).toBe(true)
    } finally {
      rect.mockRestore()
    }
  })

  it('moves nothing for people who ask for less motion', async () => {
    const matchMedia = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia
    try {
      renderPage()
      await userEvent.click(skill('Python'))
      expect(results()).not.toBeNull()
      expect(animate).not.toHaveBeenCalled()
    } finally {
      window.matchMedia = matchMedia
    }
  })

  it('on phones: one row of chips that scrolls sideways and stays at the top, the stops below it', async () => {
    renderPage('/?tk=Python')
    const box = toolkit().querySelector('[data-tk-skills]') as HTMLElement
    const classes = box.className.split(/\s+/)
    // Below md: a sticky, sideways-scrolling row...
    expect(classes).toEqual(expect.arrayContaining(['sticky', 'top-0', 'flex', 'overflow-x-auto']))
    // ...and from md the compact list beside the results.
    expect(classes).toEqual(expect.arrayContaining(['md:static', 'md:flex-col', 'md:overflow-y-auto']))
    expect(toolkit().querySelector('[data-view]')?.className).toContain('md:grid-cols-[300px_minmax(0,1fr)]')
    // The group names stay for screen readers only; the chips do not wrap.
    for (const h of within(box).getAllByRole('heading', { level: 3 })) expect(h.className).toContain('max-md:sr-only')
    for (const ul of box.querySelectorAll('ul')) expect(ul.className).toContain('flex-nowrap')
    // The results come after the chips in the document.
    expect(box.compareDocumentPosition(results()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('leaves the journey alone: its own ?skill= filter still works, and the toolkit does not drive it', async () => {
    renderPage('/?skill=LangGraph')
    expect(document.getElementById('journey')).toHaveTextContent('where I used LangGraph')
    expect(skill('LangGraph')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(skill('Python'))
    expect(params().get('skill')).toBe('LangGraph')
    expect(params().get('tk')).toBe('Python')
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).not.toContain(document.getElementById('journey'))
  })
})

describe('the toolkit URL', () => {
  const skills = ['Python', 'Node.js']
  it('reads a known skill in any spelling, and ignores unknown ones', () => {
    expect(parseToolkitQuery('?tk=python&tkview=all', skills)).toEqual({ skill: 'Python', everything: true })
    expect(parseToolkitQuery('?tk=node%20js', skills)).toEqual({ skill: 'Node.js', everything: false })
    expect(parseToolkitQuery('?tk=COBOL&tkview=all', skills)).toEqual({ skill: null, everything: false })
  })

  it('keeps the other parameters (the journey\'s)', () => {
    expect(toolkitSearch('?show=projects&tk=Python', { skill: 'Node.js', everything: true })).toBe('?show=projects&tk=Node.js&tkview=all')
    expect(toolkitSearch('?tk=Python&tkview=all', { skill: null, everything: false })).toBe('')
  })
})
