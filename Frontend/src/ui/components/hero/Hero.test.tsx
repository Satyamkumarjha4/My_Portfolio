import { describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Hero from './Hero'
import { splitName } from '../../utils/names'
import PhotoStack from './PhotoStack'
import { PHOTO_SIZES, photoSrcSet } from './photoSources'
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
  it('shows the status line, the name and the summary from site.ts, with no headline between them', () => {
    renderHero()
    expect(screen.getByText('Now · testing the hero')).toBeInTheDocument()
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent('Ada Byron Lovelace')
    // The first name sits on a line of its own.
    expect(h1.querySelector('br')).not.toBeNull()
    const bio = screen.getByText('A bio for the test.')
    // The summary comes straight after the name: the old one-line headline is gone.
    expect(h1.nextElementSibling).toBe(bio)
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

  it('has no photo stack while none of the photos in site.ts has its file (the tests have none)', () => {
    renderHero()
    expect(screen.queryByRole('button', { name: 'Show the next photo' })).toBeNull()
    expect(screen.queryByText(/Tap the stack/)).toBeNull()
  })

  it('splits the name after the first word', () => {
    expect(splitName('Satyam Kumar Jha')).toEqual(['Satyam', 'Kumar Jha'])
    expect(splitName('  Plato ')).toEqual(['Plato', ''])
  })
})

describe('PhotoStack', () => {
  const make = (n: number) => Array.from({ length: n }, (_, i) => ({ src: `/photos/${i + 1}.webp`, small: `/photos/${i + 1}-600.webp`, alt: `Photo number ${i + 1}` }))
  const files = (list: { src: string; small: string }[]) => list.flatMap((p) => [p.src, p.small])
  const photos = make(3)
  const top = () => document.querySelector('[data-pos="0"]') as HTMLElement

  it('shows nothing while no photo file exists', () => {
    const { container } = render(<PhotoStack photos={photos} present={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('leaves out the photos whose file is missing', () => {
    render(<PhotoStack photos={photos} present={files([photos[0], photos[2]])} />)
    expect(screen.getByRole('button', { name: 'Show the next photo' }).children).toHaveLength(2)
    expect(screen.getByText('Tap the stack · photo 1 of 2')).toBeInTheDocument()
  })

  it('one photo is a plain framed photo: no button, no caption, its alt text read out', () => {
    const one = make(1)
    render(<PhotoStack photos={one} present={files(one)} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/Tap the stack/)).toBeNull()
    expect(screen.getByRole('img', { name: 'Photo number 1' })).toHaveAttribute('loading', 'eager')
  })

  it('has a fixed size, so nothing moves when the photos load', () => {
    render(<PhotoStack photos={photos} present={files(photos)} />)
    const button = screen.getByRole('button', { name: 'Show the next photo' })
    // 280x340 on phones, 320x384 from sm up.
    expect(button.className.split(' ')).toEqual(expect.arrayContaining(['h-[340px]', 'w-[280px]', 'sm:h-[384px]', 'sm:w-[320px]']))
    for (const img of document.querySelectorAll('img')) {
      expect(img).toHaveAttribute('width', '300')
      expect(img).toHaveAttribute('height', '320')
    }
    // No text inside the button besides its label (its accessible name must match what it shows).
    expect(button).toHaveTextContent(/^$/)
  })

  it('offers both widths, and loads the photos on show straight away, ahead of the rest', () => {
    render(<PhotoStack photos={photos} present={files(photos)} />)
    const images = [...document.querySelectorAll('img')]
    expect(images[0]).toHaveAttribute('srcset', '/photos/1-600.webp 600w, /photos/1.webp 1200w')
    expect(images[0]).toHaveAttribute('alt', 'Photo number 1')
    expect(images[0]).toHaveAttribute('sizes')
    // The three on show load first (the most tilted one is the browser's largest image), with the
    // sizes the build's preload uses.
    expect(images.map((img) => img.getAttribute('loading'))).toEqual(['eager', 'eager', 'eager'])
    expect(images.map((img) => img.getAttribute('fetchpriority'))).toEqual(['high', 'high', 'high'])
    expect(images[0]).toHaveAttribute('sizes', PHOTO_SIZES)
    expect(images[0]).toHaveAttribute('srcset', photoSrcSet(photos[0], files(photos)))
  })

  it('the photos hidden under the third frame load after the page has loaded and the browser is idle', () => {
    vi.useFakeTimers()
    try {
      const six = make(6)
      render(<PhotoStack photos={six} present={files(six)} />)
      const shown = () => [...document.querySelectorAll('img')].map((img) => img.alt)
      expect(shown()).toEqual(['Photo number 1', 'Photo number 2', 'Photo number 3'])
      // Every frame is there from the start, so nothing moves when the rest arrive.
      expect(document.querySelectorAll('[data-photo]')).toHaveLength(6)
      act(() => void vi.advanceTimersByTime(2500))
      expect(shown()).toHaveLength(6)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a tap loads the hidden photos at once, three taps before the first of them is on top', () => {
    const six = make(6)
    render(<PhotoStack photos={six} present={files(six)} />)
    // Before the idle wait is over.
    expect(document.querySelectorAll('img')).toHaveLength(3)
    act(() => void screen.getByRole('button').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
    expect(document.querySelectorAll('img')).toHaveLength(6)
  })

  it('has no srcset when the half-size copy is missing', () => {
    render(<PhotoStack photos={photos} present={photos.map((p) => p.src)} />)
    expect(document.querySelector('img')).not.toHaveAttribute('srcset')
  })

  it('a tap brings the next photo to the top, and after the last comes the first again', async () => {
    const user = userEvent.setup()
    render(<PhotoStack photos={photos} present={files(photos)} />)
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

  it('takes any number of photos; frames below the third sit exactly under it', async () => {
    const user = userEvent.setup()
    const six = make(6)
    render(<PhotoStack photos={six} present={files(six)} />)
    const frames = [...screen.getByRole('button', { name: 'Show the next photo' }).children] as HTMLElement[]
    expect(frames).toHaveLength(6)
    const at = (pos: number) => frames.find((f) => f.dataset.pos === String(pos))!.style.transform
    expect(at(3)).toBe(at(2))
    expect(at(5)).toBe(at(2))
    expect(at(1)).not.toBe(at(2))
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole('button'))
    expect(screen.getByText('Tap the stack · photo 1 of 6')).toBeInTheDocument()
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
