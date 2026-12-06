import { describe, expect, it } from 'vitest'
import { decideSnap, type SnapInput } from './snap'

// One screen (≥768 × ≥640): the journey is one window tall under a 64px bar; the toolkit starts one
// journey-height below it, at 1536.
const one = (o: Partial<SnapInput>): SnapInput => ({
  y: 0, J: 800, dir: 1, delta: 100, fresh: true, oneScreen: true,
  listAtTop: true, listAtEnd: false, pointerInList: false, innerScrollerCanMove: false, ...o,
})
// A phone: the journey is a long normal section from 780; the toolkit starts at 4000.
const phone = (o: Partial<SnapInput>): SnapInput => ({
  y: 0, J: 780, dir: 1, delta: 60, fresh: true, oneScreen: false,
  listAtTop: true, listAtEnd: true, pointerInList: false, innerScrollerCanMove: false, ...o,
})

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

  it('at the journey, outside the timeline: down goes on into the toolkit as usual; a fresh gesture up glides to the hero', () => {
    for (const list of [{}, { listAtTop: false }, { listAtTop: false, listAtEnd: true }]) {
      expect(decideSnap(one({ y: 800, delta: 120, ...list }))).toBeNull()
      expect(decideSnap(one({ y: 802, delta: 120, fresh: false, ...list }))).toBeNull()
      expect(decideSnap(one({ y: 800, dir: -1, delta: -120, ...list }))).toBe(0)
      // The tail of the gesture that brought the page here is swallowed, not a second glide.
      expect(decideSnap(one({ y: 798, dir: -1, delta: -120, fresh: false, ...list }))).toBe('swallow')
    }
  })

  it('at the journey, over the timeline: the list scrolls natively until its end', () => {
    expect(decideSnap(one({ y: 800, pointerInList: true }))).toBeNull()
    expect(decideSnap(one({ y: 800, pointerInList: true, fresh: false }))).toBeNull()
    expect(decideSnap(one({ y: 800, dir: -1, delta: -50, listAtTop: false, pointerInList: true }))).toBeNull()
  })

  it('at the journey, over the timeline at its end: the page goes on (no glide, nothing swallowed)', () => {
    const end = { y: 800, listAtEnd: true, listAtTop: false, pointerInList: true }
    expect(decideSnap(one(end))).toBeNull()
    expect(decideSnap(one({ ...end, fresh: false }))).toBeNull()
    expect(decideSnap(one({ ...end, dir: -1, delta: -100 }))).toBeNull()
  })

  it('at the journey, over the timeline at its top: a fresh gesture up glides to the hero; momentum is swallowed', () => {
    expect(decideSnap(one({ y: 800, dir: -1, delta: -100, pointerInList: true }))).toBe(0)
    expect(decideSnap(one({ y: 802, dir: -1, delta: -100, pointerInList: true, fresh: false }))).toBe('swallow')
    expect(decideSnap(one({ y: 800, pointerInList: true }))).toBeNull()
  })

  it('at the journey, the scroll keys drive the timeline wherever focus is, then the page goes on', () => {
    expect(decideSnap(one({ y: 800, delta: 680, byKey: true }))).toEqual({ list: 680 })
    expect(decideSnap(one({ y: 800, dir: -1, delta: -90, listAtTop: false, byKey: true }))).toEqual({ list: -90 })
    expect(decideSnap(one({ y: 800, listAtEnd: true, listAtTop: false, byKey: true }))).toBeNull()
    expect(decideSnap(one({ y: 800, dir: -1, delta: -90, byKey: true }))).toBe(0)
  })

  it('between the journey and the toolkit, and through the toolkit: the page scrolls, both ways', () => {
    expect(decideSnap(one({ y: 1100 }))).toBeNull()
    expect(decideSnap(one({ y: 1100, dir: -1, delta: -100 }))).toBeNull()
    expect(decideSnap(one({ y: 1536 }))).toBeNull()
    expect(decideSnap(one({ y: 1536, dir: -1, delta: -100 }))).toBeNull()
    expect(decideSnap(one({ y: 1600, dir: -1, delta: -100, fresh: false }))).toBeNull()
    expect(decideSnap(one({ y: 2400, dir: 1 }))).toBeNull()
  })

  it('coming up across the journey’s top stops there, before the hero', () => {
    expect(decideSnap(one({ y: 850, dir: -1, delta: -100 }))).toBe(800)
    expect(decideSnap(one({ y: 850, dir: -1, delta: -40 }))).toBeNull()
  })

  it('a toolkit list under the pointer that can still scroll goes first', () => {
    expect(decideSnap(one({ y: 1536, dir: -1, delta: -100, innerScrollerCanMove: true }))).toBeNull()
    expect(decideSnap(one({ y: 850, dir: -1, delta: -100, innerScrollerCanMove: true }))).toBeNull()
  })
})

describe('decideSnap, phone or short window', () => {
  it('down above the journey glides to it', () => {
    expect(decideSnap(phone({ y: 0 }))).toBe(780)
    expect(decideSnap(phone({ y: 600, fresh: false }))).toBe(780)
  })

  it('through the journey, into the toolkit and on to the footer, scrolling is normal both ways', () => {
    for (const y of [780, 2000, 3220, 3500, 4000, 5000]) {
      expect(decideSnap(phone({ y }))).toBeNull()
      if (y > 900) expect(decideSnap(phone({ y, dir: -1, delta: -60 }))).toBeNull()
    }
  })

  it('going up across the journey’s top stops there; up at its top glides to the hero', () => {
    expect(decideSnap(phone({ y: 820, dir: -1, delta: -60 }))).toBe(780)
    expect(decideSnap(phone({ y: 780, dir: -1, delta: -60 }))).toBe(0)
    expect(decideSnap(phone({ y: 780, dir: -1, delta: -60, fresh: false }))).toBe('swallow')
  })

  it('the rules are the same for the keys and the wheel (no list to drive)', () => {
    expect(decideSnap(phone({ y: 2000, byKey: true }))).toBeNull()
    expect(decideSnap(phone({ y: 2000, pointerInList: true }))).toBeNull()
    expect(decideSnap(phone({ y: 3220, byKey: true }))).toBeNull()
    expect(decideSnap(phone({ y: 0, byKey: true }))).toBe(780)
  })
})
