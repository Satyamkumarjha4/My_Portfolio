import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import TechCarousel from './TechCarousel'
import type { TechStack } from './TechTypes'

const stacks: TechStack[] = ['Python', 'Java', 'Go'].map((name) => ({ name, category: 'Languages', iconName: `icon-${name}`, proficiency: 80, description: `${name} desc` }))

const prefersReducedMotion = (on: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: on && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}

// jsdom has no layout: make the strip look wider than its box so that scrolling has somewhere to go.
let scrollWidth: PropertyDescriptor | undefined
beforeEach(() => {
  vi.useFakeTimers()
  scrollWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth')
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => 5000 })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 500 })
})
afterEach(() => {
  vi.useRealTimers()
  if (scrollWidth) Object.defineProperty(HTMLElement.prototype, 'scrollWidth', scrollWidth)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth
  prefersReducedMotion(false)
})

const strip = () => document.querySelector('.scrollbar-hide') as HTMLElement
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('TechCarousel', () => {
  it('scrolls by itself, and has a visible pause button that stops it', () => {
    prefersReducedMotion(false)
    render(<TechCarousel techStacks={stacks} selectedCategory="All" />)
    tick(1000)
    const moved = strip().scrollLeft
    expect(moved).toBeGreaterThan(0)

    click('Pause carousel')
    expect(screen.getByRole('button', { name: 'Play carousel' })).toBeInTheDocument()
    const stopped = strip().scrollLeft
    tick(2000)
    expect(strip().scrollLeft).toBe(stopped)
  })

  it('play starts it again', () => {
    prefersReducedMotion(false)
    render(<TechCarousel techStacks={stacks} selectedCategory="All" />)
    click('Pause carousel')
    const stopped = strip().scrollLeft
    click('Play carousel')
    tick(1000)
    expect(strip().scrollLeft).toBeGreaterThan(stopped)
  })

  it('holds still while a card is hovered, as before', () => {
    prefersReducedMotion(false)
    render(<TechCarousel techStacks={stacks} selectedCategory="All" />)
    tick(500)
    fireEvent.mouseEnter(screen.getAllByText('Python')[0])
    const held = strip().scrollLeft
    tick(1000)
    expect(strip().scrollLeft).toBe(held)
    fireEvent.mouseLeave(screen.getAllByText('Python')[0])
    tick(1000)
    expect(strip().scrollLeft).toBeGreaterThan(held)
  })

  it('does not scroll by itself when the user prefers reduced motion, and offers Play', () => {
    prefersReducedMotion(true)
    render(<TechCarousel techStacks={stacks} selectedCategory="All" />)
    tick(3000)
    expect(strip().scrollLeft).toBe(0)
    expect(strip().style.scrollBehavior).toBe('auto')
    expect(screen.getByRole('button', { name: 'Play carousel' })).toBeInTheDocument()
  })

  it('under reduced motion Play starts it on request, and Pause stops it again', () => {
    prefersReducedMotion(true)
    render(<TechCarousel techStacks={stacks} selectedCategory="All" />)
    click('Play carousel')
    tick(1000)
    expect(strip().scrollLeft).toBeGreaterThan(0)
    click('Pause carousel')
    const stopped = strip().scrollLeft
    tick(1000)
    expect(strip().scrollLeft).toBe(stopped)
  })

  it('smooth scrolling is only used without the reduced-motion preference', () => {
    prefersReducedMotion(false)
    render(<TechCarousel techStacks={stacks} selectedCategory="All" />)
    expect(strip().style.scrollBehavior).toBe('smooth')
  })

  it('filters by category as before', () => {
    render(<TechCarousel techStacks={[...stacks, { ...stacks[0], name: 'React', category: 'Frontend' }]} selectedCategory="Frontend" />)
    expect(screen.queryAllByText('Python')).toHaveLength(0)
    expect(screen.getAllByText('React').length).toBeGreaterThan(0)
  })
})
