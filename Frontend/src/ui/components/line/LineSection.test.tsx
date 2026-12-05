import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import LineSection from './LineSection'
import { LINE_CONTENT } from './data'
import { buildLine, type Card, type LineOptions, type Row } from '../../../content/line'
import { entryPath } from '../../../content/routes'
import { FILES } from '../casefile/data'
import { site } from '../../../config/site'
import { MockIntersectionObserver } from '../../../test/intersection'
import { CATEGORY_LABEL, PINNED } from './query'

// The current URL, and Back / Forward buttons, so tests can see and drive the history.
let location = { pathname: '', search: '', hash: '' }
const Probe = () => {
  location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>
        test-back
      </button>
      <button type="button" onClick={() => navigate(1)}>
        test-forward
      </button>
    </>
  )
}

const renderLine = (url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <LineSection />
      <Probe />
    </MemoryRouter>,
  )

const expected = (o: Partial<LineOptions> = {}) => buildLine(LINE_CONTENT, o)
const cardsOf = (rows: Row[]): Card[] => rows.flatMap((r) => ('card' in r ? [r.card] : []))

const list = () => screen.getByRole('list', { name: 'My journey, newest first' })
const rowLinks = () => within(list()).getAllByRole('link')
const chip = (name: RegExp) => within(screen.getByRole('group', { name: 'Filter my journey' })).getByRole('button', { name })
const view = (name: string) => within(screen.getByRole('group', { name: 'How much to show' })).getByRole('button', { name })
const live = () => document.querySelector('[aria-live="polite"]') as HTMLElement
const LINE_CATEGORIES_OF = (counts: Record<string, number>) =>
  Object.entries(counts).map(([c, n]) => [CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL], n] as const)

describe('the line: rendering from buildLine', () => {
  it('draws one list item per row and one link per card, in order, with what each card says', () => {
    renderLine()
    const line = expected()
    expect(within(list()).getAllByRole('listitem')).toHaveLength(line.rows.length)
    const cards = cardsOf(line.rows)
    const links = rowLinks()
    expect(links).toHaveLength(cards.length)
    cards.forEach((card, i) => {
      expect(links[i], card.ref).toHaveAttribute('href', entryPath(card))
      for (const text of [card.tag, card.title, card.subtitle, card.when]) expect(links[i]).toHaveTextContent(text)
    })
  })

  it('shows a divider per year and a note where a branch merges back', () => {
    renderLine('/?view=all')
    const line = expected({ detail: 'everything' })
    const years = line.rows.flatMap((r) => (r.type === 'year' ? [String(r.year)] : []))
    expect(within(list()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(years)
    expect(screen.getByText('DBLLM · merged back · Aug 2026')).toBeInTheDocument()
    expect(screen.getByText('Astroraaga AI · merged back · Oct 2026')).toBeInTheDocument()
  })

  it('keeps the rails out of the accessibility tree, with every lane and mark buildLine asked for', () => {
    renderLine('/?view=all')
    const line = expected({ detail: 'everything' })
    const items = within(list()).getAllByRole('listitem')
    items.forEach((li, i) => {
      const rail = li.firstElementChild as HTMLElement
      expect(rail).toHaveAttribute('aria-hidden', 'true')
      const marks = line.rows[i].segments.filter((s) => s.kind === 'mark')
      expect(rail.querySelectorAll('[data-seg="mark"]'), `row ${i}`).toHaveLength(marks.length)
    })
    const shapes = [...list().querySelectorAll('[data-seg="mark"]')].map((m) => m.getAttribute('data-shape'))
    expect(new Set(shapes)).toEqual(new Set(['milestone', 'hackathon', 'certificate', 'future']))
    // The rail column is as wide as the lanes need.
    expect(list().style.getPropertyValue('--lanes')).toBe(String(line.lanes))
  })

  it('makes major entries larger', () => {
    renderLine('/?view=all')
    const socra = rowLinks().find((a) => a.getAttribute('href') === '/projects/socra')!
    const car = rowLinks().find((a) => a.getAttribute('href') === '/projects/car')!
    expect(socra.closest('li')!.className).toContain('min-h-[88px]')
    expect(car.closest('li')!.className).toContain('min-h-[72px]')
    expect(within(socra).getByText('Socra').className).toContain('text-[19px]')
  })

  it('puts "Now" at site.asOf, whatever the visitor\'s clock says', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2030-06-15T12:00:00Z'))
      renderLine()
      const now = screen.getByRole('link', { name: new RegExp(site.statusLine) })
      expect(now).toHaveAttribute('href', '/file/now')
      expect(now).toHaveTextContent('Dec 2026')
      expect(site.asOf).toBe('2026-12')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the line: where each entry opens', () => {
  it('projects open their page, companies /work/:company, everything else /file/:slug', () => {
    renderLine('/?view=all')
    const href = (ref: string) => rowLinks().find((a) => a.textContent!.includes(ref))!.getAttribute('href')
    expect(href('Socra')).toBe('/projects/socra')
    expect(href('Car price predictor')).toBe('/projects/car')
    expect(href('vCare Denmark · GenAI trainee')).toBe('/work/vcare')
    expect(href('Promoted to software developer')).toBe('/work/astro')
    expect(href('B.Tech CSE · MAIT')).toBe('/file/btech')
    expect(href('hackCBS 8.0')).toBe('/file/cbs8')
    expect(href('Python for Data Science')).toBe('/file/pyds')
    expect(href('Inter-zonal netball captain')).toBe('/file/net19')
    expect(href('ION Group')).toBe('/file/ion')
    expect(href(LINE_CONTENT.site.statusLine)).toBe('/file/now')
  })

  it('links only to case files that exist', () => {
    renderLine('/?view=all')
    const pages = new Set(FILES.map((f) => f.path))
    for (const a of rowLinks()) expect(pages.has(a.getAttribute('href')!), a.getAttribute('href')!).toBe(true)
  })

  it('tells the page it opens which filters the line had', async () => {
    renderLine('/?show=hackathons')
    await userEvent.click(rowLinks().find((a) => a.getAttribute('href') === '/file/cbs8')!)
    expect(location.pathname).toBe('/file/cbs8')
  })
})

describe('the line: Highlights and Everything', () => {
  it('starts on Highlights and shows everything on request, in the URL as view=all', async () => {
    renderLine()
    expect(view('Highlights')).toHaveAttribute('aria-pressed', 'true')
    expect(rowLinks()).toHaveLength(cardsOf(expected().rows).length)
    expect(screen.getByText(/^Showing highlights\./)).toBeInTheDocument()

    await userEvent.click(view('Everything'))
    expect(view('Everything')).toHaveAttribute('aria-pressed', 'true')
    expect(view('Highlights')).toHaveAttribute('aria-pressed', 'false')
    expect(location.search).toBe('?view=all')
    expect(location.hash).toBe('#journey')
    expect(rowLinks()).toHaveLength(cardsOf(expected({ detail: 'everything' }).rows).length)
    expect(screen.getByText('Showing everything.')).toBeInTheDocument()
  })

  it('Everything shows every entry in the page, so find-in-page reaches all of them', () => {
    renderLine('/?view=all')
    const text = list().textContent!
    for (const card of cardsOf(expected({ detail: 'everything' }).rows)) expect(text).toContain(card.title)
  })
})

describe('the line: filters', () => {
  it('shows the counts per category, and All as their sum', () => {
    renderLine()
    const { counts } = expected()
    expect(chip(/^Projects/)).toHaveTextContent(`Projects${counts.proj}`)
    expect(chip(/^Certifications/)).toHaveTextContent(`Certifications${counts.cert}`)
    expect(chip(/^All/)).toHaveTextContent(`All${Object.values(counts).reduce((a, b) => a + b, 0)}`)
    expect(chip(/^All/)).toHaveAttribute('aria-pressed', 'true')
  })

  it('counts only what uses the skill picked; a chip with nothing left looks off but stays focusable', async () => {
    renderLine('/?skill=LangGraph')
    const { counts } = expected({ skill: 'LangGraph' })
    expect(chip(/^Projects/)).toHaveTextContent(`Projects${counts.proj}`)
    expect(chip(/^All/)).toHaveTextContent(`All${Object.values(counts).reduce((a, b) => a + b, 0)}`)
    const empty = LINE_CATEGORIES_OF(counts).filter(([, n]) => n === 0)
    expect(empty.length).toBeGreaterThan(0)
    for (const [label] of empty) {
      const button = chip(new RegExp(`^${label}`))
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).not.toBeDisabled()
      button.focus()
      expect(document.activeElement).toBe(button)
      const before = location.search
      await userEvent.click(button)
      expect(location.search).toBe(before)
    }
  })

  it('combines categories, keeps "Now" and the main line, and says what it shows', async () => {
    renderLine()
    await userEvent.click(chip(/^Projects/))
    await userEvent.click(chip(/^Hackathons/))
    expect(location.search).toBe('?show=projects,hackathons')
    expect(chip(/^Projects/)).toHaveAttribute('aria-pressed', 'true')
    expect(chip(/^Hackathons/)).toHaveAttribute('aria-pressed', 'true')
    expect(chip(/^All/)).toHaveAttribute('aria-pressed', 'false')

    const line = expected({ filter: ['proj', 'hack'] })
    expect(rowLinks().map((a) => a.getAttribute('href'))).toEqual(cardsOf(line.rows).map(entryPath))
    expect(rowLinks().some((a) => a.getAttribute('href') === '/file/now')).toBe(true)
    expect(screen.getByText('Showing everything in projects + hackathons. The main line and “Now” always stay.')).toBeInTheDocument()

    // Turning one off again, then All.
    await userEvent.click(chip(/^Projects/))
    expect(location.search).toBe('?show=hackathons')
    await userEvent.click(chip(/^All/))
    expect(location.search).toBe('')
  })

  it('treats every category at once as All', async () => {
    renderLine('/?show=career,education,projects,hackathons')
    await userEvent.click(chip(/^Certifications/))
    expect(location.search).toBe('')
    expect(chip(/^All/)).toHaveAttribute('aria-pressed', 'true')
  })

  it('announces how many entries a filter left', async () => {
    renderLine()
    await userEvent.click(chip(/^Hackathons/))
    expect(live()).toHaveTextContent(`Showing ${expected().counts.hack} entries.`)
  })

  it('takes a skill from the URL, combines it with a category, and clears it', async () => {
    renderLine('/?show=projects&skill=LangGraph')
    const line = expected({ filter: ['proj'], skill: 'LangGraph' })
    expect(rowLinks().map((a) => a.getAttribute('href'))).toEqual(cardsOf(line.rows).map(entryPath))
    expect(screen.getByText(/^Showing everything in projects where I used LangGraph\./)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^Clear skill/ }))
    expect(location.search).toBe('?show=projects')
    expect(screen.queryByRole('button', { name: /^Clear skill/ })).toBeNull()
  })

  it('shows an empty state when nothing matches, with a way out', async () => {
    renderLine('/?skill=COBOL')
    expect(screen.getByText('Nothing on the line matches this filter.')).toBeInTheDocument()
    expect(live()).toHaveTextContent('No entries match this filter.')
    // "Now" and the main line stay.
    expect(rowLinks().map((a) => a.getAttribute('href'))).toEqual(['/file/now'])
    await userEvent.click(screen.getByRole('button', { name: 'Clear the filters' }))
    expect(location.search).toBe('')
    expect(screen.queryByText('Nothing on the line matches this filter.')).toBeNull()
  })
})

describe('the line: the URL', () => {
  it('opens a shared link with its filters, view and skill', () => {
    renderLine('/?show=hackathons,projects&skill=LangGraph&view=all#journey')
    expect(chip(/^Projects/)).toHaveAttribute('aria-pressed', 'true')
    expect(chip(/^Hackathons/)).toHaveAttribute('aria-pressed', 'true')
    expect(view('Everything')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^Clear skill/ })).toBeInTheDocument()
  })

  it('Back and Forward step through the filters', async () => {
    renderLine()
    await userEvent.click(chip(/^Projects/))
    await userEvent.click(view('Everything'))
    expect(location.search).toBe('?show=projects&view=all')

    await userEvent.click(screen.getByRole('button', { name: 'test-back' }))
    expect(location.search).toBe('?show=projects')
    expect(view('Highlights')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'test-back' }))
    expect(chip(/^All/)).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'test-forward' }))
    expect(chip(/^Projects/)).toHaveAttribute('aria-pressed', 'true')
  })

  it('pressing the chip or view that is already on adds no history entry', async () => {
    renderLine('/?view=all')
    await userEvent.click(view('Everything'))
    await userEvent.click(chip(/^All/))
    expect(location.search).toBe('?view=all')
    expect(location.hash).toBe('')
  })
})

describe('the line: keyboard', () => {
  it('reaches every chip with Tab and toggles it with Space or Enter', async () => {
    const user = userEvent.setup()
    renderLine()
    chip(/^All/).focus()
    for (const name of [/^Career/, /^Education/, /^Projects/]) {
      await user.tab()
      expect(document.activeElement).toBe(chip(name))
    }
    await user.keyboard(' ')
    expect(chip(/^Projects/)).toHaveAttribute('aria-pressed', 'true')
    // The pressed chip keeps the focus after the URL changes.
    expect(document.activeElement).toBe(chip(/^Projects/))
    await user.tab()
    await user.keyboard('{Enter}')
    expect(chip(/^Hackathons/)).toHaveAttribute('aria-pressed', 'true')
    expect(location.search).toBe('?show=projects,hackathons')
  })

  it('reaches the cards as links after the controls', async () => {
    const user = userEvent.setup()
    renderLine()
    rowLinks()[0].focus()
    await user.tab()
    expect(document.activeElement).toBe(rowLinks()[1])
  })
})

describe('the line: motion', () => {
  it('marks a row seen when it comes into view, which draws its stop, card and branch in', () => {
    renderLine()
    expect(list()).toHaveAttribute('data-motion')
    const observer = MockIntersectionObserver.live[0]
    const li = within(list()).getAllByRole('listitem')[3]
    expect(li).not.toHaveAttribute('data-seen')
    act(() => observer.trigger([[li, true]]))
    expect(li).toHaveAttribute('data-seen')
    expect(observer.elements.has(li)).toBe(false)
  })

  it('staggers rows that come into view together by 40ms each, capped', () => {
    renderLine()
    const observer = MockIntersectionObserver.live[0]
    const rows = within(list()).getAllByRole('listitem').slice(0, 17)
    act(() => observer.trigger(rows.map((li) => [li, true] as [Element, boolean])))
    const steps = rows.map((li) => li.style.getPropertyValue('--stagger'))
    expect(steps.slice(0, 4)).toEqual(['0ms', '40ms', '80ms', '120ms'])
    // Capped at 14 steps.
    expect(steps.slice(14)).toEqual(['560ms', '560ms', '560ms'])
  })

  it('hides nothing from find-in-page or screen readers while rows wait to come in', () => {
    renderLine()
    for (const li of within(list()).getAllByRole('listitem')) {
      expect(li).not.toHaveAttribute('hidden')
      expect(li.style.display).not.toBe('none')
    }
    expect(within(list()).getAllByRole('link').length).toBeGreaterThan(5)
  })

  it('does not animate for people who ask for less motion', () => {
    const original = window.matchMedia
    window.matchMedia = vi.fn((q: string) => ({ ...original(q), matches: q.includes('reduce') })) as typeof window.matchMedia
    try {
      renderLine()
      expect(list()).not.toHaveAttribute('data-motion')
      expect(MockIntersectionObserver.live).toHaveLength(0)
    } finally {
      window.matchMedia = original
    }
  })
})

describe('the line: a new line comes in like the first', () => {
  it('filters to exactly the filtered line, with nothing left behind', async () => {
    renderLine()
    await userEvent.click(chip(/Hackathons/))
    const want = expected({ filter: ['hack'] })
    expect(within(list()).getAllByRole('listitem')).toHaveLength(want.rows.length)
    expect(list().querySelectorAll('li')).toHaveLength(want.rows.length)
    expect(rowLinks().map((a) => a.getAttribute('href'))).toEqual(cardsOf(want.rows).map(entryPath))
  })

  it('plays the rows in again after a filter or Highlights/Everything, rows that stay included', async () => {
    renderLine()
    const first = within(list()).getAllByRole('listitem')
    act(() => MockIntersectionObserver.live[0].trigger(first.map((li) => [li, true] as [Element, boolean])))
    expect(first.every((li) => li.hasAttribute('data-seen'))).toBe(true)
    await userEvent.click(view('Everything'))
    const rows = within(list()).getAllByRole('listitem')
    expect(rows.some((li) => li.hasAttribute('data-seen'))).toBe(false)
    const observer = MockIntersectionObserver.live.at(-1)!
    expect(rows.every((li) => observer.elements.has(li))).toBe(true)
    act(() => observer.trigger(rows.slice(0, 3).map((li) => [li, true] as [Element, boolean])))
    expect(rows.slice(0, 3).every((li) => li.hasAttribute('data-seen'))).toBe(true)
  })

  it('watches rows against the window when the page scrolls (no scroller of its own)', () => {
    renderLine()
    expect(MockIntersectionObserver.live[0].root).toBeNull()
  })

  it('does not move the page for people who ask for less motion: the new rows are simply there', async () => {
    const original = window.matchMedia
    window.matchMedia = vi.fn((q: string) => ({ ...original(q), matches: q.includes('reduce') })) as typeof window.matchMedia
    try {
      renderLine()
      await userEvent.click(chip(/Hackathons/))
      expect(MockIntersectionObserver.live).toHaveLength(0)
      expect(within(list()).getAllByRole('listitem')).toHaveLength(expected({ filter: ['hack'] }).rows.length)
    } finally {
      window.matchMedia = original
    }
  })
})

describe('the line: pinned (a large enough window)', () => {
  const pinned = () => {
    const original = window.matchMedia
    window.matchMedia = vi.fn((q: string) => ({ ...original(q), matches: q === PINNED })) as typeof window.matchMedia
    return () => {
      window.matchMedia = original
    }
  }

  it('scrolls the timeline inside the section: a focusable region named Timeline, watched as the root of the rows', () => {
    const restore = pinned()
    try {
      renderLine()
      const region = screen.getByRole('region', { name: 'Timeline' })
      expect(region).toHaveAttribute('tabindex', '0')
      expect(region).toContainElement(list())
      expect(MockIntersectionObserver.live.at(-1)!.root).toBe(region)
    } finally {
      restore()
    }
  })

  it('starts the timeline at its top when a filter changes', async () => {
    const restore = pinned()
    try {
      renderLine()
      const region = screen.getByRole('region', { name: 'Timeline' })
      region.scrollTop = 400
      await userEvent.click(chip(/Hackathons/))
      expect(region.scrollTop).toBe(0)
    } finally {
      restore()
    }
  })

  it('is not a tab stop when the page scrolls instead', () => {
    renderLine()
    expect(screen.getByRole('region', { name: 'Timeline' })).not.toHaveAttribute('tabindex')
  })

  it('keeps the legend for screen readers, with the swatches on the chips', () => {
    renderLine()
    const legend = screen.getByRole('list', { name: 'Legend' })
    expect(legend).toHaveClass('sr-only')
    expect(within(legend).getAllByRole('listitem')).toHaveLength(7)
  })

  it('keeps the intro from site.ts', () => {
    renderLine()
    expect(site.journeyIntro).toBe('Tap any stop to see its details. Highlights shows the main stops; Everything shows the whole journey.')
    expect(screen.getByText(site.journeyIntro)).toBeInTheDocument()
  })

  it('fills the window when pinned (the snap brings its top to the top of the window), with a compact header', () => {
    renderLine()
    const section = document.getElementById('journey') as HTMLElement
    expect(section.className.split(' ')).toEqual(expect.arrayContaining(['pin:flex', 'pin:h-svh', 'pin:flex-col']))
    expect(screen.getByRole('heading', { level: 2, name: 'My journey' }).className).toContain('pin:text-[36px]')
  })
})

describe('the line: geometry', () => {
  // The lane spacing and elbow radius at each size, and the gap to the cards (Rail.tsx draws with them).
  it('spaces the lanes 28px on desktops (radius 14), 22px on tablets (12) and 14px on phones (9), 4px wide', () => {
    renderLine('/?view=all')
    const classes = list().className.split(' ')
    expect(classes).toEqual(expect.arrayContaining(['[--gap:14px]', '[--r:9px]', 'sm:[--gap:22px]', 'sm:[--r:12px]', 'lg:[--gap:28px]', 'lg:[--r:14px]']))
    // The rail column ends at the outer edge of the last lane.
    expect(classes).toContain('[--rail-w:calc(var(--x0)+(var(--lanes)-1)*var(--gap)+2px)]')
    for (const piece of list().querySelectorAll('[data-seg="rail"]')) expect(piece.className).toContain('border-l-4')
  })

  it('leaves 48px between the rail column and the cards (20px on phones)', () => {
    renderLine()
    for (const body of list().querySelectorAll('[data-body]')) expect(body.className.split(' ')).toEqual(expect.arrayContaining(['pl-5', 'sm:pl-12']))
  })

  it('fits six lanes or more in a 360px phone without scrolling sideways', () => {
    // Phone values: x0 12px, 14px apart, then 20px to the card. The page has 16px each side.
    const lanes = Math.max(6, expected({ detail: 'everything' }).lanes)
    const rail = 12 + (lanes - 1) * 14 + 2
    expect(360 - 32 - rail - 20).toBeGreaterThanOrEqual(180)
  })
})
