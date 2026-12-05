import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Hero from './Hero'
import { splitName } from '../../utils/names'
import PhotoStack from './PhotoStack'
import projectsJson from '../../../content/projects.json'
import type { Project } from '../../../content/schema'

// Invented values, so the test shows the hero takes its words from site.ts and not from its own markup.
vi.mock('../../../config/site', async (importOriginal) => {
  const real = (await importOriginal<typeof import('../../../config/site')>()).site
  return {
    site: {
      ...real,
      name: 'Ada Byron Lovelace',
      statusLine: 'Now · testing the hero',
      roleLine: 'A role line for the test.',
      bio: 'A bio for the test.',
      photos: ['/photos/a.jpg', '/photos/b.jpg', '/photos/c.jpg'],
    },
  }
})

const renderHero = () =>
  render(
    <MemoryRouter>
      <Hero />
    </MemoryRouter>,
  )

describe('Hero', () => {
  it('shows the status line, the name, the role line and the bio from site.ts', () => {
    renderHero()
    expect(screen.getByText('Now · testing the hero')).toBeInTheDocument()
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent('Ada Byron Lovelace')
    // The first name sits on a line of its own.
    expect(h1.querySelector('br')).not.toBeNull()
    expect(screen.getByText('A role line for the test.')).toBeInTheDocument()
    expect(screen.getByText('A bio for the test.')).toBeInTheDocument()
  })

  it('"Ride my journey" goes to the journey; "Open the latest case file" opens the latest Major project', () => {
    renderHero()
    // The arrow is decoration: the name is the words.
    expect(screen.getByRole('link', { name: 'Ride my journey' })).toHaveAttribute('href', '/#journey')
    // Worked out here without the code under test: the Major project that started last, the
    // earlier one in the list on a tie.
    const majors = (projectsJson as unknown as Project[]).filter((p) => p.tier === 'major' && p.period)
    const expected = majors.reduce((best, p) => (p.period!.start > best.period!.start ? p : best))
    const open = screen.getByRole('link', { name: /^Open the latest case file/ })
    expect(open).toHaveAttribute('href', `/projects/${expected.slug}`)
    expect(open).toHaveAccessibleName(`Open the latest case file: ${expected.title}`)
  })

  it('has the photo stack with one frame per photo in site.ts', () => {
    renderHero()
    expect(screen.getByRole('button', { name: 'Show the next photo' }).children).toHaveLength(3)
  })

  it('splits the name after the first word', () => {
    expect(splitName('Satyam Kumar Jha')).toEqual(['Satyam', 'Kumar Jha'])
    expect(splitName('  Plato ')).toEqual(['Plato', ''])
  })
})

describe('PhotoStack', () => {
  const photos = ['/photos/1.jpg', '/photos/2.jpg', '/photos/3.jpg']
  const top = () => document.querySelector('[data-pos="0"]') as HTMLElement

  it('shows empty frames of the same size, and no image, while the files do not exist', () => {
    render(<PhotoStack photos={photos} present={[]} />)
    expect(document.querySelectorAll('img')).toHaveLength(0)
    const button = screen.getByRole('button', { name: 'Show the next photo' })
    // 240x300 on phones (4:5), 260x320 from sm up.
    expect(button.className.split(' ')).toEqual(expect.arrayContaining(['h-[300px]', 'w-[240px]', 'sm:h-[320px]', 'sm:w-[260px]']))
    expect(top()).toHaveAttribute('data-photo', '1')
    // No text inside the button besides its label (its accessible name must match what it shows).
    expect(button).toHaveTextContent(/^$/)
  })

  it('shows the photos that exist, with a fixed size so nothing moves when they load', () => {
    render(<PhotoStack photos={photos} present={['/photos/2.jpg']} />)
    const images = document.querySelectorAll('img')
    expect(images).toHaveLength(1)
    expect(images[0]).toHaveAttribute('src', '/photos/2.jpg')
    expect(images[0]).toHaveAttribute('width')
    expect(images[0]).toHaveAttribute('height')
  })

  it('a tap brings the next photo to the top, and after the last comes the first again', async () => {
    const user = userEvent.setup()
    render(<PhotoStack photos={photos} present={[]} />)
    const button = screen.getByRole('button', { name: 'Show the next photo' })
    expect(screen.getByText('Tap the stack · photo 1 of 3')).toBeInTheDocument()

    await user.click(button)
    expect(screen.getByText('Tap the stack · photo 2 of 3')).toBeInTheDocument()
    expect(top()).toHaveAttribute('data-photo', '2')
    expect(top().style.zIndex).toBe('3')

    await user.click(button)
    await user.click(button)
    expect(screen.getByText('Tap the stack · photo 1 of 3')).toBeInTheDocument()
    expect(top()).toHaveAttribute('data-photo', '1')
  })
})

describe('Hero: full screen', () => {
  it('fills the window under the top bar, with the cue button near its bottom', () => {
    renderHero()
    expect(document.getElementById('top')?.className).toContain('min-h-[calc(100svh-var(--topbar-h))]')
    const cue = screen.getByRole('button', { name: 'Ride my journey' })
    // A real button, at least 44px tall.
    expect(cue.tagName).toBe('BUTTON')
    expect(cue.className.split(' ')).toContain('h-11')
    // Hidden on short windows, where it would sit on the content.
    expect(cue.parentElement?.className).toContain('[@media(max-height:599.98px)]:hidden')
  })

  it('the cue pulses until the page first scrolls, then stays still', () => {
    renderHero()
    const cue = screen.getByRole('button', { name: 'Ride my journey' })
    expect(cue).toHaveAttribute('data-cue', 'pulse')
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
    expect(cue).toHaveAttribute('data-cue', 'still')
  })

  it('the pulse runs three times at most, and only for people who have not asked for less motion', () => {
    const css = readFileSync(resolve(__dirname, '../../../index.css'), 'utf8')
    const motion = css.slice(css.indexOf("The hero's cue"))
    const block = motion.slice(0, motion.indexOf('@keyframes hero-cue-ring'))
    expect(block).toMatch(/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.hero-cue\[data-cue="pulse"\]::before \{\s*animation: hero-cue-ring 2\.5s [^;]* 3;/)
    expect(block).toMatch(/\.hero-cue\[data-cue="pulse"\] \.hero-cue-arrow \{\s*animation: hero-cue-arrow 2\.5s [^;]* 3;/)
    // The arrow dips 4px.
    expect(motion).toMatch(/@keyframes hero-cue-arrow[^@]*translate: 0 4px/)
  })

  it('the cue glides to the journey and focuses its heading', async () => {
    const journey = document.createElement('section')
    journey.id = 'journey'
    journey.innerHTML = '<h2 tabindex="-1" data-section-heading>My journey</h2>'
    document.body.append(journey)
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    try {
      renderHero()
      await userEvent.click(screen.getByRole('button', { name: 'Ride my journey' }))
      expect(document.activeElement).toHaveTextContent('My journey')
      expect(window.location.hash).toBe('#journey')
    } finally {
      scrollTo.mockRestore()
      journey.remove()
    }
  })
})
