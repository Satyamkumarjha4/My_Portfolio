import { describe, expect, it } from 'vitest'
import { decideSnap, settleTarget, type SnapInput } from './snap'

// One screen (≥768 × ≥640): the journey is one window tall under a 64px bar, so the toolkit starts
// one journey-height below it.
const one = (o: Partial<SnapInput>): SnapInput => ({
  y: 0, J: 800, T: 1536, viewportH: 800, headerH: 64, dir: 1, delta: 100, fresh: true, oneScreen: true,
  listAtTop: true, listAtEnd: false, pointerInList: false, innerScrollerCanMove: false, ...o,
})
// A phone: the journey is a long normal section. E, its last row at the bottom of the window, is
// T - (844 - 64) = 3220.
const phone = (o: Partial<SnapInput>): SnapInput => ({
  y: 0, J: 780, T: 4000, viewportH: 844, headerH: 64, dir: 1, delta: 60, fresh: true, oneScreen: false,
  listAtTop: true, listAtEnd: true, pointerInList: false, innerScrollerCanMove: false, ...o,
})
const E = 4000 - (844 - 64)

describe('decideSnap, one screen', () => {
  it('hero → journey: any downward gesture above the journey glides to it', () => {
    expect(decideSnap(one({ y: 0 }))).toBe(800)
    expect(decideSnap(one({ y: 500, fresh: false }))).toBe(800)
    expect(decideSnap(one({ y: 795 }))).toBe(800)
  })

  it('up inside the hero goes all the way to the top', () => {
    expect(decideSnap(one({ y: 300, dir: -1, delta: -100 }))).toBe(0)
    expect(decideSnap(one({ y: 0, dir: -1, delta: -100 }))).toBeNull()
  })

  it('at the journey, outside the timeline: a fresh gesture goes on, down to the toolkit, up to the hero', () => {
    // Wherever the list is: outside it, the wheel no longer drives it.
    for (const list of [{}, { listAtTop: false }, { listAtTop: false, listAtEnd: true }]) {
      expect(decideSnap(one({ y: 800, delta: 120, ...list }))).toBe(1536)
      expect(decideSnap(one({ y: 800, dir: -1, delta: -120, ...list }))).toBe(0)
      // Momentum from the gesture before is swallowed.
      expect(decideSnap(one({ y: 802, delta: 120, fresh: false, ...list }))).toBe('swallow')
      expect(decideSnap(one({ y: 798, dir: -1, delta: -120, fresh: false, ...list }))).toBe('swallow')
    }
  })

  it('at the journey, over the timeline: the list scrolls natively until its end', () => {
    expect(decideSnap(one({ y: 800, pointerInList: true }))).toBeNull()
    expect(decideSnap(one({ y: 800, pointerInList: true, fresh: false }))).toBeNull()
    expect(decideSnap(one({ y: 800, dir: -1, delta: -50, listAtTop: false, pointerInList: true }))).toBeNull()
  })

  it('at the journey, over the timeline at its end: a fresh gesture down glides to the toolkit; momentum is swallowed', () => {
    const end = { y: 800, listAtEnd: true, listAtTop: false, pointerInList: true }
    expect(decideSnap(one(end))).toBe(1536)
    expect(decideSnap(one({ ...end, fresh: false }))).toBe('swallow')
    // Going up from its end, the list scrolls.
    expect(decideSnap(one({ ...end, dir: -1, delta: -100 }))).toBeNull()
  })

  it('at the journey, over the timeline at its top: a fresh gesture up glides to the hero; momentum is swallowed', () => {
    expect(decideSnap(one({ y: 800, dir: -1, delta: -100, pointerInList: true }))).toBe(0)
    expect(decideSnap(one({ y: 802, dir: -1, delta: -100, pointerInList: true, fresh: false }))).toBe('swallow')
    // Going down from its top, the list scrolls.
    expect(decideSnap(one({ y: 800, pointerInList: true }))).toBeNull()
  })

  it('at the journey, the scroll keys drive the timeline wherever focus is, then go on', () => {
    expect(decideSnap(one({ y: 800, delta: 680, byKey: true }))).toEqual({ list: 680 })
    expect(decideSnap(one({ y: 800, dir: -1, delta: -90, listAtTop: false, byKey: true }))).toEqual({ list: -90 })
    expect(decideSnap(one({ y: 800, listAtEnd: true, listAtTop: false, byKey: true }))).toBe(1536)
    expect(decideSnap(one({ y: 800, dir: -1, delta: -90, byKey: true }))).toBe(0)
  })

  it('stuck between the journey and the toolkit: down to the toolkit, up to the journey', () => {
    expect(decideSnap(one({ y: 1100, dir: 1 }))).toBe(1536)
    expect(decideSnap(one({ y: 1100, dir: -1, delta: -100 }))).toBe(800)
  })

  it('at the toolkit going up: a toolkit list that can still scroll goes first', () => {
    expect(decideSnap(one({ y: 1536, dir: -1, delta: -100, innerScrollerCanMove: true }))).toBeNull()
  })

  it('at the toolkit going up: a fresh gesture glides back to the journey; momentum is swallowed', () => {
    expect(decideSnap(one({ y: 1536, dir: -1, delta: -100 }))).toBe(800)
    expect(decideSnap(one({ y: 1536, dir: -1, delta: -100, fresh: false }))).toBe('swallow')
  })

  it('coming up from below the toolkit stops at its top first', () => {
    expect(decideSnap(one({ y: 1600, dir: -1, delta: -100 }))).toBe(1536)
    // Not yet crossing it: normal scrolling.
    expect(decideSnap(one({ y: 2400, dir: -1, delta: -100 }))).toBeNull()
    // A toolkit list under the pointer scrolls instead.
    expect(decideSnap(one({ y: 1600, dir: -1, delta: -100, innerScrollerCanMove: true }))).toBeNull()
  })

  it('below the toolkit top, scrolling is normal (toolkit → footer)', () => {
    expect(decideSnap(one({ y: 1536, dir: 1 }))).toBeNull()
    expect(decideSnap(one({ y: 2400, dir: 1 }))).toBeNull()
    // A toolkit list that can move takes a downward gesture too.
    expect(decideSnap(one({ y: 1536, dir: 1, innerScrollerCanMove: true }))).toBeNull()
  })
})

describe('decideSnap, phone or short window', () => {
  it('down above the journey glides to it', () => {
    expect(decideSnap(phone({ y: 0 }))).toBe(780)
    expect(decideSnap(phone({ y: 600, fresh: false }))).toBe(780)
  })

  it('inside the journey, scrolling is normal until its last row reaches the bottom of the screen', () => {
    expect(decideSnap(phone({ y: 780 }))).toBeNull()
    expect(decideSnap(phone({ y: 2000 }))).toBeNull()
    expect(decideSnap(phone({ y: 2000, dir: -1, delta: -60 }))).toBeNull()
  })

  it('at the journey’s end, a downward gesture glides to the toolkit (momentum is swallowed)', () => {
    expect(decideSnap(phone({ y: E }))).toBe(4000)
    expect(decideSnap(phone({ y: E + 100 }))).toBe(4000)
    expect(decideSnap(phone({ y: E, fresh: false }))).toBe('swallow')
  })

  it('up at the toolkit glides to the journey’s end', () => {
    expect(decideSnap(phone({ y: 4000, dir: -1, delta: -60 }))).toBe(E)
    expect(decideSnap(phone({ y: 4000, dir: -1, delta: -60, fresh: false }))).toBe('swallow')
    // A journey shorter than the window: its top.
    expect(decideSnap(phone({ y: 1000, T: 1000, J: 780, dir: -1, delta: -60 }))).toBe(780)
  })

  it('going up across the journey’s top stops there; up at its top glides to the hero', () => {
    expect(decideSnap(phone({ y: 820, dir: -1, delta: -60 }))).toBe(780)
    expect(decideSnap(phone({ y: 780, dir: -1, delta: -60 }))).toBe(0)
    expect(decideSnap(phone({ y: 780, dir: -1, delta: -60, fresh: false }))).toBe('swallow')
  })

  it('coming up from the footer stops at the toolkit first', () => {
    expect(decideSnap(phone({ y: 4040, dir: -1, delta: -60 }))).toBe(4000)
  })

  it('the journey rule is the same for the keys and the wheel (no list to drive)', () => {
    expect(decideSnap(phone({ y: 2000, byKey: true }))).toBeNull()
    expect(decideSnap(phone({ y: 2000, pointerInList: true }))).toBeNull()
    expect(decideSnap(phone({ y: E, byKey: true }))).toBe(4000)
  })

  it('below the toolkit, scrolling is normal', () => {
    expect(decideSnap(phone({ y: 4000 }))).toBeNull()
    expect(decideSnap(phone({ y: 5000, dir: -1, delta: -60 }))).toBeNull()
  })
})

describe('settleTarget (a phone fling that came to rest between the journey and the toolkit)', () => {
  const base = { T: 4000, viewportH: 844, headerH: 64 }
  it('settles on the nearer side', () => {
    expect(settleTarget({ ...base, y: E + 100 })).toBe(E)
    expect(settleTarget({ ...base, y: 4000 - 100 })).toBe(4000)
  })
  it('leaves any other place alone', () => {
    expect(settleTarget({ ...base, y: E })).toBeNull()
    expect(settleTarget({ ...base, y: 4000 })).toBeNull()
    expect(settleTarget({ ...base, y: 1000 })).toBeNull()
    expect(settleTarget({ ...base, y: 4500 })).toBeNull()
  })
})
