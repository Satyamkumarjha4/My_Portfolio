import { describe, expect, it, vi } from 'vitest'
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
      photos: ['a', 'b', 'c'].map((n) => ({ src: `/photos/${n}.webp`, small: `/photos/${n}-600.webp`, alt: `Photo ${n}` })),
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
    const rides = screen.getAllByRole('link', { name: 'Ride my journey' })
    expect(rides).toHaveLength(2) // the main button and the cue
    for (const link of rides) expect(link).toHaveAttribute('href', '/#journey')
    expect(rides[0]).toHaveTextContent('Ride my journey ↓')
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
  const photos = [1, 2, 3].map((n) => ({ src: `/photos/${n}.webp`, small: `/photos/${n}-600.webp`, alt: `Photo number ${n}` }))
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
    render(<PhotoStack photos={photos} present={['/photos/2.webp']} />)
    const images = document.querySelectorAll('img')
    expect(images).toHaveLength(1)
    expect(images[0]).toHaveAttribute('src', '/photos/2.webp')
    expect(images[0]).toHaveAttribute('alt', 'Photo number 2')
    expect(images[0]).toHaveAttribute('width')
    expect(images[0]).toHaveAttribute('height')
    // No half-size copy, so no srcset pointing at a missing file.
    expect(images[0]).not.toHaveAttribute('srcset')
  })

  it('offers both widths, and loads only the first photo straight away', () => {
    const files = photos.flatMap((p) => [p.src, p.small])
    render(<PhotoStack photos={photos} present={files} />)
    const images = [...document.querySelectorAll('img')]
    expect(images[0]).toHaveAttribute('srcset', '/photos/1-600.webp 600w, /photos/1.webp 1200w')
    expect(images[0]).toHaveAttribute('sizes')
    expect(images.map((img) => img.getAttribute('loading'))).toEqual(['eager', 'lazy', 'lazy'])
  })

  it('a tap brings the next photo to the top, and after the last comes the first again', async () => {
    const user = userEvent.setup()
    render(<PhotoStack photos={photos} present={[]} />)
    const button = screen.getByRole('button', { name: 'Show the next photo' })
    expect(screen.getByText('Tap the stack · photo 1 of 3')).toBeInTheDocument()

    await user.click(button)
    expect(screen.getByText('Tap the stack · photo 2 of 3')).toBeInTheDocument()
    // Screen readers also hear what the photo on top shows.
    expect(screen.getByText('Tap the stack · photo 2 of 3').closest('p')).toHaveTextContent('photo 2 of 3: Photo number 2')
    expect(top()).toHaveAttribute('data-photo', '2')
    expect(top().style.zIndex).toBe('3')

    await user.click(button)
    await user.click(button)
    expect(screen.getByText('Tap the stack · photo 1 of 3')).toBeInTheDocument()
    expect(top()).toHaveAttribute('data-photo', '1')
  })
})

describe('Hero: full screen', () => {
  it('fills the window under the top bar, with a cue that links to the journey', () => {
    renderHero()
    expect(document.getElementById('top')?.className).toContain('min-h-[calc(100svh-var(--topbar-h))]')
    const cue = document.querySelector('[data-cue]') as HTMLElement
    expect(cue).toHaveAttribute('href', '/#journey')
    expect(cue).toHaveTextContent('Ride my journey ↓')
    // Hidden on short windows, where it would sit on the content.
    expect(cue.className).toContain('[@media(max-height:599.98px)]:hidden')
  })

  it('the cue pulses until the page first scrolls, then stays still for good', () => {
    renderHero()
    const cue = document.querySelector('[data-cue]') as HTMLElement
    expect(cue).toHaveAttribute('data-cue', 'pulse')
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 4 })
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(cue).toHaveAttribute('data-cue', 'pulse')
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 40 })
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(cue).toHaveAttribute('data-cue', 'still')
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
    act(() => void window.dispatchEvent(new Event('scroll')))
    expect(cue).toHaveAttribute('data-cue', 'still')
  })
})
