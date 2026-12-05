import { describe, expect, it } from 'vitest'
import { domeClip, glowPath, maxDepth, revealFrame, revealProgress, springMoving, springStep, type Spring } from './reveal'

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6)

describe('revealFrame', () => {
  it('covered (p = 0): the deepest dome, the glow at full strength, the card down, small and shaded', () => {
    const f = revealFrame(0, 0, 1280, false)
    expect(f).toEqual({ d: 96, glowOpacity: 1, translate: 28, scale: 0.955, shade: 0.45 })
  })

  it('fully revealed (p = 1): flat, no glow, the card in place and clear', () => {
    const f = revealFrame(1, 0, 1280, false)
    expect(f).toEqual({ d: 0, glowOpacity: 0, translate: 0, scale: 1, shade: 0 })
  })

  it('eases out (e = 1 - (1 - p)^3): most of the change comes early', () => {
    const p = 0.3
    const e = 1 - Math.pow(0.7, 3)
    const f = revealFrame(p, 0, 1280, false)
    close(f.d, 96 * (1 - e))
    close(f.glowOpacity, Math.min(1, (1 - e) * 2.2))
    close(f.translate, (1 - e) * 28)
    close(f.scale, 0.955 + 0.045 * e)
    close(f.shade, (1 - e) * 0.45)
    // At 8% the edge is still deep; the glow stays at full strength until e passes 1 - 1/2.2.
    expect(revealFrame(0.08, 0, 1280, false).d).toBeGreaterThan(60)
    expect(revealFrame(0.15, 0, 1280, false).glowOpacity).toBe(1)
    expect(revealFrame(0.3, 0, 1280, false).glowOpacity).toBeLessThan(1)
  })

  it('a phone (under 600 wide) has a shallower dome', () => {
    expect(maxDepth(599)).toBe(56)
    expect(maxDepth(600)).toBe(96)
    expect(revealFrame(0, 0, 390, false).d).toBe(56)
  })

  it('the kick adds to the depth, less as the footer opens, and never makes it negative', () => {
    close(revealFrame(0, 20, 1280, false).d, 96 + 20)
    close(revealFrame(0.5, 20, 1280, false).d, 96 * Math.pow(0.5, 3) + 20 * 0.7)
    expect(revealFrame(1, -18, 1280, false).d).toBe(0)
    close(revealFrame(1, 10, 1280, false).d, 4)
  })

  it('less motion: a fixed half-depth edge, the glow still shown, no transform, no shade, no kick', () => {
    for (const p of [0, 0.3, 1]) {
      const f = revealFrame(p, 30, 1280, true)
      expect(f.d).toBe(48)
      expect(f.translate).toBe(0)
      expect(f.scale).toBe(1)
      expect(f.shade).toBe(0)
      expect(f.glowOpacity).toBe(revealFrame(p, 0, 1280, false).glowOpacity)
    }
    expect(revealFrame(0, 0, 390, true).d).toBe(28)
    expect(revealFrame(0, 0, 390, true).glowOpacity).toBe(1)
  })

  it('p outside 0..1 is clamped', () => {
    expect(revealFrame(-1, 0, 1280, false)).toEqual(revealFrame(0, 0, 1280, false))
    expect(revealFrame(2, 0, 1280, false)).toEqual(revealFrame(1, 0, 1280, false))
  })
})

describe('revealProgress', () => {
  it('is the uncovered part of the footer, or of the window when the footer is taller', () => {
    expect(revealProgress(-300, 736, 800)).toBe(0)
    close(revealProgress(184, 736, 800), 0.25)
    expect(revealProgress(736, 736, 800)).toBe(1)
    close(revealProgress(400, 1600, 800), 0.5)
    expect(revealProgress(900, 736, 800)).toBe(1)
    expect(revealProgress(10, 0, 800)).toBe(0)
  })
})

describe('the spring', () => {
  const run = (v: number, frames: number, from: Spring = { kick: 0, kv: 0 }) => {
    let s = from
    for (let i = 0; i < frames; i++) s = springStep(s, v)
    return s
  }

  it('follows one step of: kv += (target - kick) * 0.18; kv *= 0.72; kick += kv', () => {
    const s = springStep({ kick: 2, kv: 1 }, 1)
    // target = clamp(18, -18, 34) = 18
    const kv = (1 + (18 - 2) * 0.18) * 0.72
    close(s.kv, kv)
    close(s.kick, 2 + kv)
  })

  it('settles on v * 18, held between -18 and 34', () => {
    close(run(1, 200).kick, 18)
    close(run(5, 200).kick, 34)
    close(run(-5, 200).kick, -18)
  })

  it('comes back to rest when the scrolling stops, and then needs no more frames', () => {
    const moving = run(3, 10)
    expect(springMoving(moving)).toBe(true)
    const rest = run(0, 200, moving)
    expect(springMoving(rest)).toBe(false)
    expect(springMoving({ kick: 0.2, kv: -0.2 })).toBe(false)
  })
})

describe('the edge’s shapes', () => {
  it('the clip: a dome rising d in the middle; none when flat', () => {
    expect(domeClip(1280, 3000, 96)).toBe("path('M0 0 H1280 V3000 Q640 2808.0 0 3000 Z')")
    expect(domeClip(1280, 3000, 0.4)).toBe('')
  })

  it('the glow: the same curve, in a box with 40px above and below', () => {
    expect(glowPath(1280, 96)).toBe('M0 136.0 Q640 -56.0 1280 136.0')
    // A quadratic's middle is (start + 2 × control + end) / 4: 40 from the box's top, d above its ends.
    const [y0, cy] = [96 + 40, 40 - 96]
    expect((y0 + 2 * cy + y0) / 4).toBe(40)
  })
})
