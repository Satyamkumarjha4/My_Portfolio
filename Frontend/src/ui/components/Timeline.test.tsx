import { afterEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Timeline from './Timeline'
import { TimelineCard, CLAMP_CHARS, type TimelineItemType } from './TimelineCard'
import { TYPE_TOKENS } from './timelineTypes'
import timelineJson from '../../content/timeline.json'

const items = timelineJson as unknown as TimelineItemType[]
const count = (type: string) => items.filter((i) => i.type === type).length

const mobile = (on: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: on && query.includes('max-width'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}
afterEach(() => mobile(false))

const cards = () => document.querySelectorAll('[data-timeline-card]')
const chip = (name: RegExp) => screen.getByRole('button', { name })

describe('Timeline', () => {
  it('shows every entry as a card in an ordered list, newest first', () => {
    render(<Timeline />)
    expect(cards()).toHaveLength(items.length)
    expect(document.querySelectorAll('ol > li')).toHaveLength(items.length)
    const titles = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    expect(titles[0]).toBe('ION Group')
    expect(titles).toHaveLength(items.length)
  })

  it('has chips for All and for each type that has entries, with counts', () => {
    render(<Timeline />)
    const group = screen.getByRole('group', { name: 'Filter the timeline' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual([
      `All${items.length}`,
      `Education${count('EDUCATION')}`,
      `Work${count('WORK')}`,
      `Hackathons${count('HACKATHON')}`,
    ])
  })

  it('a chip filters the cards and says so in the polite live region', async () => {
    const user = userEvent.setup()
    render(<Timeline />)
    expect(screen.getByRole('status')).toHaveTextContent(`Showing all ${items.length} entries`)
    await user.click(chip(/Hackathons/))
    expect(cards()).toHaveLength(count('HACKATHON'))
    expect(chip(/Hackathons/)).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(`Showing ${count('HACKATHON')} hackathons`)
    await user.click(chip(/Education/))
    expect(cards()).toHaveLength(count('EDUCATION'))
    expect(screen.getByRole('status')).toHaveTextContent(`Showing ${count('EDUCATION')} education entries`)
    await user.click(chip(/All/))
    expect(cards()).toHaveLength(items.length)
  })

  it('only the current entry gets a "Now" marker, taken from its date label', () => {
    const entry = (id: string, date: string): TimelineItemType => ({ id, title: `Entry ${id}`, date, description: 'x', type: 'EDUCATION' })
    render(<Timeline items={[entry('a', '2023 - 2027 (Expected)'), entry('b', '2022')]} />)
    const now = screen.getAllByText('Now')
    expect(now).toHaveLength(1)
    expect(now[0].closest('article')).toHaveTextContent('Entry a')
  })

  it('marks the B.Tech entry, and only it, as "Now" in the real content', () => {
    render(<Timeline />)
    const now = screen.getAllByText('Now')
    expect(now).toHaveLength(1)
    expect(now[0].closest('article')).toHaveTextContent('B.Tech CSE · MAIT')
  })

  it('shows the remarks of an entry as a badge', () => {
    render(<Timeline />)
    const article = screen.getByRole('heading', { level: 4, name: /Smart India Hackathon 2024/ }).closest('article') as HTMLElement
    const badge = within(article).getByText('AI/ML and database')
    expect(badge.className).toContain('rounded-full')
    expect(badge.className).toContain(TYPE_TOKENS.HACKATHON.badge.split(' ')[0])
  })

  it('has no scroll-linked progress line: nothing is animated by scroll, and cards appear once', () => {
    const { container } = render(<Timeline />)
    // The rail is a plain, static line.
    const rail = container.querySelector('[aria-hidden="true"].absolute')
    expect(rail?.className).toContain('w-px')
    expect(rail?.getAttribute('style')).toBeNull()
    expect(container.querySelector('[style*="scaleY"], [style*="scale-y"]')).toBeNull()
    // Every card is mounted hidden and revealed by the viewport (once), never switched off again.
    for (const a of container.querySelectorAll('article')) expect(a.getAttribute('style')).toContain('opacity: 0')
  })

  it('uses the same unhidden source for the heading level it is given', () => {
    const { rerender } = render(<Timeline headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Academic & Professional Timeline' })).toBeInTheDocument()
    rerender(<Timeline headingLevel={2} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Academic & Professional Timeline' })).toBeInTheDocument()
  })

  it('shows a message and no chips when there is nothing', () => {
    render(<Timeline items={[]} />)
    expect(screen.getByText('No timeline entries yet.')).toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })

  it('on a phone the cards sit on one rail on the left, all text left aligned', () => {
    mobile(true)
    const { container } = render(<Timeline />)
    expect(container.querySelector('[aria-hidden="true"].absolute')?.className).toContain('left-16')
    for (const a of container.querySelectorAll('article')) expect(a.className).toContain('text-left')
  })
})

describe('type tokens', () => {
  it('give each kind its own colour and a real icon: indigo education, emerald work, amber hackathon', () => {
    expect(TYPE_TOKENS.EDUCATION.node).toContain('indigo')
    expect(TYPE_TOKENS.WORK.node).toContain('emerald')
    expect(TYPE_TOKENS.HACKATHON.node).toContain('amber')
    for (const t of Object.values(TYPE_TOKENS)) expect(t.Icon).toBeDefined()
    expect(new Set(Object.values(TYPE_TOKENS).map((t) => t.Icon)).size).toBe(3)
  })

  it('each card shows the colour of its type on its dot', () => {
    const { container } = render(<Timeline />)
    const dots = [...container.querySelectorAll('li > div > div.rounded-full')]
    expect(dots.filter((d) => d.className.includes('bg-amber-500'))).toHaveLength(count('HACKATHON'))
    expect(dots.filter((d) => d.className.includes('bg-indigo-500'))).toHaveLength(count('EDUCATION'))
    expect(dots.filter((d) => d.className.includes('bg-emerald-500'))).toHaveLength(count('WORK'))
  })
})

describe('TimelineCard on a phone', () => {
  const long: TimelineItemType = { id: 'x', title: 'T', date: '2020', description: 'word '.repeat(60).trim(), type: 'WORK' }
  const short: TimelineItemType = { ...long, id: 'y', description: 'A short one.' }

  it('cuts a long description to three lines and expands it with More / Less', async () => {
    const user = userEvent.setup()
    render(<TimelineCard item={long} isLeft={false} isMobile />)
    const text = document.getElementById('timeline-x-text') as HTMLElement
    expect(long.description.length).toBeGreaterThan(CLAMP_CHARS)
    expect(text.className).toContain('line-clamp-3')
    const more = screen.getByRole('button', { name: 'More' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    expect(more).toHaveAttribute('aria-controls', 'timeline-x-text')
    await user.click(more)
    expect(text.className).not.toContain('line-clamp-3')
    expect(screen.getByRole('button', { name: 'Less' })).toHaveAttribute('aria-expanded', 'true')
    await user.click(screen.getByRole('button', { name: 'Less' }))
    expect(text.className).toContain('line-clamp-3')
  })

  it('has no More button for a short description, or on a wide screen', () => {
    const { rerender } = render(<TimelineCard item={short} isLeft={false} isMobile />)
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    rerender(<TimelineCard item={long} isLeft={false} isMobile={false} />)
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    expect(document.getElementById('timeline-x-text')?.className).not.toContain('line-clamp')
  })

  it('shows no remarks badge or Now marker when the entry has neither', () => {
    render(<TimelineCard item={short} isLeft={false} isMobile />)
    expect(screen.queryByText('Now')).not.toBeInTheDocument()
    expect(document.querySelector('p.rounded-full.border')).toBeNull()
  })

  it('puts the type name above the title', () => {
    render(<TimelineCard item={short} isLeft={false} isMobile />)
    expect(screen.getByText('Work')).toBeInTheDocument()
  })
})
