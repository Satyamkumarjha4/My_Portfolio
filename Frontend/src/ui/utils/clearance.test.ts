import { describe, expect, it } from 'vitest'
import { liftToClear, type Box } from './clearance'

// A 48px button resting 16px from the bottom right of a 390x844 window.
const rest: Box = { left: 326, top: 780, right: 374, bottom: 828 }
const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom })

describe('liftToClear', () => {
  it('stays put when nothing is under it or within the gap', () => {
    expect(liftToClear(rest, [], 8, 500)).toBe(0)
    // Beside it, more than the gap away.
    expect(liftToClear(rest, [box(40, 790, 300, 810)], 8, 500)).toBe(0)
    // Below it, more than the gap away.
    expect(liftToClear(rest, [box(300, 840, 380, 860)], 8, 500)).toBe(0)
  })

  it('rises just enough to clear a box under it, leaving the gap', () => {
    // A tile from 770 to 820: the button's bottom goes to 770 - 8.
    expect(liftToClear(rest, [box(40, 770, 350, 820)], 8, 500)).toBe(828 - 770 + 8)
    // A box only within the gap counts too.
    expect(liftToClear(rest, [box(300, 832, 380, 840)], 8, 500)).toBe(828 - 832 + 8)
  })

  it('keeps rising past a stack of boxes until it finds room, and stops in the first gap wide enough', () => {
    // Three tiles 46px tall with 6px between them (too little room), then 100px of nothing.
    const tiles = [box(40, 770, 350, 816), box(40, 718, 350, 764), box(40, 666, 350, 712), box(40, 500, 350, 560)]
    expect(liftToClear(rest, tiles, 8, 600)).toBe(828 - 666 + 8)
  })

  it('never rises past the most it may', () => {
    const wall = Array.from({ length: 20 }, (_, i) => box(0, 800 - i * 40, 390, 836 - i * 40))
    expect(liftToClear(rest, wall, 8, 300)).toBe(300)
  })
})
