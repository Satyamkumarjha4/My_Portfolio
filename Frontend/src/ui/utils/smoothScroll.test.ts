import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { jumpTo, lockScroll, scrollLocked, smooth, startSmoothScroll, unlockScroll } from './smoothScroll'

// matchMedia answering `matches` for the queries listed.
const media = (matching: string[]) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) => ({ matches: matching.includes(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  )
const flush = () => new Promise((r) => setTimeout(r, 0))

// jsdom has no ResizeObserver; Lenis watches the page's size with one.
class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}
beforeAll(() => vi.stubGlobal('ResizeObserver', NoResize))
afterAll(() => vi.unstubAllGlobals())

afterEach(() => {
  vi.restoreAllMocks()
  for (const r of ['menu', 'lightbox']) unlockScroll(r)
})

describe('the smooth scroll (Lenis)', () => {
  it('starts on a mouse or trackpad, once, and is gone after its cleanup', async () => {
    media(['(any-pointer: fine)'])
    const stop = startSmoothScroll()
    await vi.waitFor(() => expect(smooth()).not.toBeNull())
    // A second start does not make a second instance (or a second loop).
    const again = startSmoothScroll()
    const first = smooth()
    again()
    expect(smooth()).toBe(first)
    expect(document.documentElement).toHaveClass('lenis')
    stop()
    expect(smooth()).toBeNull()
    expect(document.documentElement).not.toHaveClass('lenis')
  })

  it('does not start for a finger alone, nor for anyone who asks for less motion', async () => {
    media([])
    startSmoothScroll()()
    media(['(any-pointer: fine)', '(prefers-reduced-motion: reduce)'])
    const stop = startSmoothScroll()
    await flush()
    expect(smooth()).toBeNull()
    stop()
  })

  it('holds the page still while any lock is on, and stops Lenis meanwhile', async () => {
    media(['(any-pointer: fine)'])
    const stop = startSmoothScroll()
    await vi.waitFor(() => expect(smooth()).not.toBeNull())
    const html = document.documentElement
    lockScroll('menu')
    lockScroll('lightbox')
    expect(scrollLocked()).toBe(true)
    expect(html).toHaveAttribute('data-scroll-locked')
    expect(smooth()!.isStopped).toBe(true)
    unlockScroll('menu')
    expect(html).toHaveAttribute('data-scroll-locked')
    unlockScroll('lightbox')
    expect(html).not.toHaveAttribute('data-scroll-locked')
    expect(smooth()!.isStopped).toBe(false)
    stop()
  })

  it('jumps instantly without Lenis', () => {
    jumpTo(300)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 300)
  })
})
