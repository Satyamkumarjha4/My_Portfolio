import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { heroSnapTop, settleTarget, snapTarget, snapZone, useHeroSnap } from './useHeroSnap'

// A hero that fits the window: the journey starts one window down.
const fits = { journey: 800, view: 800 }
// A phone: the hero is taller than the window; its bottom meets the window's at 300.
const tall = { journey: 1100, view: 800 }

describe('where the snap applies', () => {
  it('in the hero, between, at the journey top, and nowhere else', () => {
    expect(snapZone({ ...fits, y: 0 })).toBe('hero')
    expect(snapZone({ ...fits, y: 300 })).toBe('between')
    expect(snapZone({ ...fits, y: 800 })).toBe('journey-top')
    expect(snapZone({ ...fits, y: 1200 })).toBeNull()
    // A tall hero scrolls normally until its bottom is in view.
    expect(heroSnapTop({ ...tall, y: 0 })).toBe(300)
    expect(snapZone({ ...tall, y: 100 })).toBeNull()
    expect(snapZone({ ...tall, y: 300 })).toBe('hero')
  })

  it('down from the hero goes to the journey; up from the journey top goes back to the hero', () => {
    expect(snapTarget({ ...fits, y: 0 }, 'down')).toBe(800)
    expect(snapTarget({ ...fits, y: 800 }, 'up')).toBe(0)
    expect(snapTarget({ ...tall, y: 1100 }, 'up')).toBe(300)
  })

  it('leaves everything else alone', () => {
    // Up at the very top, down from the journey top (into the timeline), anywhere below it.
    expect(snapTarget({ ...fits, y: 0 }, 'up')).toBeNull()
    expect(snapTarget({ ...fits, y: 800 }, 'down')).toBeNull()
    expect(snapTarget({ ...fits, y: 1400 }, 'up')).toBeNull()
    expect(snapTarget({ ...fits, y: 1400 }, 'down')).toBeNull()
    // Up from the journey top while its timeline is scrolled: the timeline scrolls.
    expect(snapTarget({ ...fits, y: 800 }, 'up', false)).toBeNull()
    // Inside a tall hero.
    expect(snapTarget({ ...tall, y: 100 }, 'down')).toBeNull()
  })

  it('a stop between the two goes to the nearer one, or to the hero when focus is in it', () => {
    expect(settleTarget({ ...fits, y: 300 }, false)).toBe(0)
    expect(settleTarget({ ...fits, y: 500 }, false)).toBe(800)
    expect(settleTarget({ ...fits, y: 500 }, true)).toBe(0)
    expect(settleTarget({ ...fits, y: 0 }, false)).toBeNull()
    expect(settleTarget({ ...fits, y: 1000 }, false)).toBeNull()
  })
})

describe('useHeroSnap', () => {
  const Page = () => {
    useHeroSnap()
    return (
      <>
        <section id="top">
          <button type="button">In the hero</button>
        </section>
        <section id="journey" />
      </>
    )
  }
  let y = 0
  const scrollTo = vi.mocked(window.scrollTo)
  const matchMedia = window.matchMedia
  beforeEach(() => {
    y = 0
    // Less motion: the page jumps at once, so the test sees where it goes.
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.id === 'journey' ? 800 - y : 0
      return { top, left: 0, right: 0, bottom: top, width: 0, height: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect
    })
    scrollTo.mockClear()
  })
  afterEach(() => {
    window.matchMedia = matchMedia
    vi.restoreAllMocks()
  })

  const wheel = (deltaY: number) => {
    const e = new WheelEvent('wheel', { deltaY, cancelable: true, bubbles: true })
    window.dispatchEvent(e)
    return e
  }

  it('a small wheel down in the hero jumps to the journey (less motion: no glide) and the page does not creep', () => {
    render(<Page />)
    const e = wheel(8)
    expect(e.defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith({ top: 800, behavior: 'instant' })
  })

  it('a small wheel up at the journey top jumps back to the hero', async () => {
    render(<Page />)
    y = 800
    await new Promise((r) => setTimeout(r, 200)) // a new gesture
    const e = wheel(-8)
    expect(e.defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it('leaves the wheel alone below the journey top', () => {
    render(<Page />)
    y = 1600
    expect(wheel(40).defaultPrevented).toBe(false)
    expect(wheel(-40).defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('Page Down and the Down arrow snap too; Space on a button presses it instead; Tab is never touched', () => {
    render(<Page />)
    const key = (k: string, target: EventTarget = document.body, shiftKey = false) => {
      const e = new KeyboardEvent('keydown', { key: k, shiftKey, cancelable: true, bubbles: true })
      target.dispatchEvent(e)
      return e
    }
    expect(key('Tab').defaultPrevented).toBe(false)
    expect(key(' ', document.querySelector('button')!).defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(key('PageDown').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, behavior: 'instant' })
    y = 800
    expect(key('ArrowUp').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' })
  })

  it('takes a clear swipe on touch, not a tiny drag', () => {
    render(<Page />)
    const touch = (type: string, clientY: number) => {
      const e = new TouchEvent(type, { cancelable: true, bubbles: true, touches: type === 'touchend' ? [] : [{ clientX: 100, clientY } as Touch] })
      window.dispatchEvent(e)
      return e
    }
    touch('touchstart', 500)
    expect(touch('touchmove', 494).defaultPrevented).toBe(true)
    touch('touchend', 494)
    expect(scrollTo).not.toHaveBeenCalled()

    touch('touchstart', 500)
    touch('touchmove', 480)
    touch('touchmove', 420)
    touch('touchend', 420)
    expect(scrollTo).toHaveBeenCalledWith({ top: 800, behavior: 'instant' })
  })
})
