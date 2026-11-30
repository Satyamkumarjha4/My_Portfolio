import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AchievementGrid from './AchievementGrid'
import AchievementCard, { CLAMP_CHARS } from './AchievementCards'
import { formatMonthYear } from './achievementTypes'
import achievementsJson from '../../content/achievements.json'
import type { Achievement } from '../../content/schema'

const real = achievementsJson as unknown as Achievement[]
const byCategory = (c: string) => real.filter((a) => a.category === c).length

// Swap the content the grid reads, for the featured / image cases (the real data has neither).
const withContent = async (data: Achievement[]) => {
  vi.resetModules()
  vi.doMock('../hooks/useContent', () => ({ useContent: () => data }))
  const mod = await import('./AchievementGrid')
  return mod.default
}

const cards = () => document.querySelectorAll('#achievements ul > li article')
const chip = (name: RegExp) => screen.getByRole('button', { name })

describe('AchievementGrid with the real content', () => {
  it('shows the first 6 of the 10 achievements, newest first, and a "Show all 10" button', () => {
    render(<AchievementGrid />)
    expect(cards()).toHaveLength(6)
    const first = real.map((a) => a.date).sort().reverse()[0]
    expect(within(cards()[0] as HTMLElement).getByText(formatMonthYear(first))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show all 10' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('Show all shows every card, and Show fewer goes back', async () => {
    const user = userEvent.setup()
    render(<AchievementGrid />)
    await user.click(screen.getByRole('button', { name: 'Show all 10' }))
    expect(cards()).toHaveLength(10)
    await user.click(screen.getByRole('button', { name: 'Show fewer' }))
    expect(cards()).toHaveLength(6)
  })

  it('has category chips with counts, and no chip for a category with nothing in it', () => {
    render(<AchievementGrid />)
    const group = screen.getByRole('group', { name: 'Filter achievements by category' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual([
      `All${real.length}`,
      `Certifications${byCategory('certification')}`,
      `Awards${byCategory('award')}`,
      `Other${byCategory('other')}`,
    ])
    expect(byCategory('hackathon')).toBe(0)
    expect(screen.queryByRole('button', { name: /Hackathons/ })).not.toBeInTheDocument()
  })

  it('a category chip filters the cards, collapses "Show all", and is announced', async () => {
    const user = userEvent.setup()
    render(<AchievementGrid />)
    await user.click(screen.getByRole('button', { name: 'Show all 10' }))
    await user.click(chip(/Other/))
    expect(cards()).toHaveLength(byCategory('other'))
    expect(chip(/Other/)).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(`Showing ${byCategory('other')} of ${byCategory('other')} other achievements`)
    expect(screen.queryByRole('button', { name: /Show all/ })).not.toBeInTheDocument() // 2 cards: nothing to expand
    await user.click(chip(/Certifications/))
    expect(cards()).toHaveLength(byCategory('certification') > 6 ? 6 : byCategory('certification'))
    expect(screen.getByRole('button', { name: `Show all ${byCategory('certification')}` })).toBeInTheDocument()
  })

  it('keeps the Newest / Oldest sort', async () => {
    const user = userEvent.setup()
    render(<AchievementGrid />)
    await user.click(screen.getByRole('button', { name: 'Show all 10' }))
    const dates = () => [...document.querySelectorAll('#achievements time')].map((t) => t.getAttribute('datetime') as string)
    expect(dates()).toEqual([...dates()].sort().reverse())
    await user.click(screen.getByRole('button', { name: /Sort by: Newest First/ }))
    expect(screen.getByRole('button', { name: /Sort by: Oldest First/ })).toBeInTheDocument()
    expect(dates()).toEqual([...dates()].sort())
  })

  it('has no featured row when nothing is featured (none are today)', () => {
    render(<AchievementGrid />)
    expect(real.some((a) => a.featured)).toBe(false)
    expect(screen.queryByText('Featured')).not.toBeInTheDocument()
  })

  it('has no iframe, and no certificate modal to open', async () => {
    const user = userEvent.setup()
    const { container } = render(<AchievementGrid />)
    await user.click(screen.getAllByRole('article')[0])
    await user.click(screen.getByRole('button', { name: 'Show all 10' }))
    expect(container.querySelector('iframe, frame, embed, object')).toBeNull()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('every credential link opens a new tab with rel="noopener noreferrer", and only cards that have one show a link', async () => {
    const user = userEvent.setup()
    render(<AchievementGrid />)
    await user.click(screen.getByRole('button', { name: 'Show all 10' }))
    const links = screen.getAllByRole('link', { name: /View credential/ })
    expect(links).toHaveLength(real.filter((a) => a.credentialUrl).length)
    for (const a of links) {
      expect(a).toHaveAttribute('target', '_blank')
      expect(a).toHaveAttribute('rel', 'noopener noreferrer')
    }
    expect(links.map((a) => a.getAttribute('href')).sort()).toEqual(real.filter((a) => a.credentialUrl).map((a) => a.credentialUrl as string).sort())
  })

  it('uses an h3 for its own heading under About, h4 for the cards', () => {
    render(<AchievementGrid headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'My Certifications & Achievements' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(6)
  })
})

describe('AchievementGrid with featured achievements', () => {
  const make = (n: number, o: Partial<Achievement> = {}): Achievement => ({
    id: `a${n}`, title: `Achievement ${n}`, date: `2024-0${(n % 9) + 1}-10T00:00:00.000Z`, overview: 'Overview.', category: 'certification', ...o,
  })

  it('pins at most three featured achievements, and does not repeat them in the grid', async () => {
    const data = [make(1, { featured: true }), make(2, { featured: true }), make(3, { featured: true }), make(4, { featured: true }), make(5), make(6)]
    const Grid = await withContent(data)
    render(<Grid />)
    const featured = screen.getByText('Featured').parentElement as HTMLElement
    expect(within(featured).getAllByRole('article')).toHaveLength(3)
    // the 4th featured one is not pinned, so it is an ordinary card
    const gridCards = [...cards()].filter((c) => !featured.contains(c))
    expect(gridCards).toHaveLength(3)
    const gridTitles = gridCards.map((c) => c.querySelector('h4')?.textContent)
    expect(gridTitles).toEqual(expect.arrayContaining(['Achievement 4', 'Achievement 5', 'Achievement 6']))
    expect(gridTitles).not.toContain('Achievement 1')
    expect(screen.getByRole('button', { name: /All.*3/ })).toBeInTheDocument()
  })

  it('shows a star on a featured card, and hides the featured row again when none are', async () => {
    const Grid = await withContent([make(1, { featured: true }), make(2)])
    const { unmount } = render(<Grid />)
    expect(screen.getByLabelText('Featured')).toBeInTheDocument()
    unmount()
    const Plain = await withContent([make(1), make(2)])
    render(<Plain />)
    expect(screen.queryByText('Featured')).not.toBeInTheDocument()
  })

  it('shows nothing but a message for no achievements at all', async () => {
    const Grid = await withContent([])
    render(<Grid />)
    expect(screen.getByText('No achievements yet.')).toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })
})

describe('AchievementCard', () => {
  const base: Achievement = { id: 'c', title: 'Python for Data Science', date: '2024-11-01T00:00:00.000Z', overview: 'Short.', category: 'certification', issuer: 'NPTEL' }

  it('shows an issuer tile with initials when there is no thumbnail', () => {
    const { container } = render(<AchievementCard achievement={base} />)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('NP')).toBeInTheDocument()
  })

  it('shows a category icon instead of initials when there is no issuer', () => {
    const { container } = render(<AchievementCard achievement={{ ...base, issuer: undefined, category: 'award' }} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg.lucide')).not.toBeNull()
    expect(screen.queryByText('NP')).not.toBeInTheDocument()
  })

  it('shows title, issuer and "Mon YYYY" (in UTC, so the month cannot slip)', () => {
    render(<AchievementCard achievement={{ ...base, date: '2024-11-01T00:00:00.000Z' }} />)
    expect(screen.getByRole('heading', { level: 4, name: 'Python for Data Science' })).toBeInTheDocument()
    expect(screen.getByText(/NPTEL ·/)).toBeInTheDocument()
    expect(screen.getByText('Nov 2024')).toHaveAttribute('datetime', '2024-11-01')
    expect(formatMonthYear('2019-12-01T00:00:00.000Z')).toBe('Dec 2019')
  })

  it('shows no issuer text when there is none', () => {
    render(<AchievementCard achievement={{ ...base, issuer: undefined }} />)
    expect(screen.queryByText(/·/)).not.toBeInTheDocument()
  })

  it('cuts a long overview to two lines with More / Less; a short one has no button', async () => {
    const user = userEvent.setup()
    const longText = 'word '.repeat(40).trim()
    expect(longText.length).toBeGreaterThan(CLAMP_CHARS)
    const { rerender } = render(<AchievementCard achievement={{ ...base, overview: longText }} />)
    const text = document.getElementById('achievement-c-text') as HTMLElement
    expect(text.className).toContain('line-clamp-2')
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(text.className).not.toContain('line-clamp-2')
    expect(screen.getByRole('button', { name: 'Less' })).toHaveAttribute('aria-expanded', 'true')
    rerender(<AchievementCard achievement={base} />)
    expect(screen.queryByRole('button', { name: /More|Less/ })).not.toBeInTheDocument()
  })

  it('links the credential in a new tab, safely, and hides the link when there is none', () => {
    const { rerender } = render(<AchievementCard achievement={{ ...base, credentialUrl: 'https://drive.google.com/file/d/x/view' }} />)
    const link = screen.getByRole('link', { name: /View credential/ })
    expect(link).toHaveAttribute('href', 'https://drive.google.com/file/d/x/view')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    rerender(<AchievementCard achievement={base} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('does not render a javascript: credential link as a working link', () => {
    render(<AchievementCard achievement={{ ...base, credentialUrl: 'javascript:alert(1)' }} />)
    expect(screen.getByRole('link', { name: /View credential/ })).toHaveAttribute('href', '#')
  })

  it('shows the thumbnail when there is one, and opens it in the lightbox (no iframe)', async () => {
    const user = userEvent.setup()
    const { container } = render(<AchievementCard achievement={{ ...base, image: '/achievement_images/cert.webp' }} />)
    const img = screen.getByRole('img', { name: 'Certificate: Python for Data Science' })
    expect(img).toHaveAttribute('src', '/achievement_images/cert.webp')
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(screen.queryByText('NP')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Enlarge the picture/ }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('img', { name: 'Certificate: Python for Data Science' })).toBeInTheDocument()
    expect(container.querySelector('iframe')).toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
