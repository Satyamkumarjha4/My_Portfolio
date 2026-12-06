// The footer reveal's motion (hooks/useTerminusReveal.ts draws it): the page's bottom edge is a dome
// that rises like a horizon over the footer, traced by a glowing line, and the footer's photo card
// settles into place. All of it follows p, how much of the footer is uncovered (0 to 1), plus a
// small spring ("kick") from the scroll speed. Pure, so it can be tested (reveal.test.ts).

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

// The dome's depth while the footer is covered: 96px, 56px on a phone.
export const maxDepth = (width: number) => (width < 600 ? 56 : 96)

// How much of the footer shows: what is uncovered under <main>, against the footer's height (or the
// window's, when the footer is taller).
export const revealProgress = (shown: number, footerH: number, viewportH: number) => {
  const of = Math.min(footerH, viewportH)
  return of > 0 ? clamp(shown / of, 0, 1) : 0
}

export interface Spring {
  kick: number
  kv: number
}

// One frame of the spring: the scroll speed v (px/ms) pulls the kick towards v*18 (between -18 and
// 34), with damping. Scrolling down fast deepens the dome a little; up flattens it.
export const springStep = ({ kick, kv }: Spring, v: number): Spring => {
  const target = clamp(v * 18, -18, 34)
  const next = (kv + (target - kick) * 0.18) * 0.72
  return { kick: kick + next, kv: next }
}

// The spring is still moving: keep drawing frames.
export const springMoving = ({ kick, kv }: Spring) => Math.abs(kick) > 0.3 || Math.abs(kv) > 0.3

export interface RevealFrame {
  d: number // the dome's depth in px (no clip under 0.5)
  glowOpacity: number // the line along the edge
  translate: number // the photo card's translateY, px
  scale: number // and its scale (transform-origin: bottom)
  shade: number // the black over the card, 0 to 0.45
}

export const revealFrame = (p: number, kick: number, width: number, reducedMotion: boolean): RevealFrame => {
  const e = 1 - Math.pow(1 - clamp(p, 0, 1), 3)
  const max = maxDepth(width)
  const glowOpacity = clamp((1 - e) * 2.2, 0, 1)
  if (reducedMotion) return { d: max / 2, glowOpacity, translate: 0, scale: 1, shade: 0 }
  return {
    d: Math.max(0, max * (1 - e) + kick * (1 - 0.6 * p)),
    glowOpacity,
    translate: (1 - e) * 28,
    scale: 0.955 + 0.045 * e,
    shade: (1 - e) * 0.45,
  }
}

// main's clip: the whole box, its bottom edge a curve that rises d in the middle.
export const domeClip = (w: number, h: number, d: number) => (d < 0.5 ? "" : `path('M0 0 H${w} V${h} Q${w / 2} ${(h - 2 * d).toFixed(1)} 0 ${h} Z')`)

// The glow's curve in its own box (40px of room above and below): the same curve as the clip.
export const GLOW_PAD = 40
export const glowPath = (w: number, d: number) => `M0 ${(d + GLOW_PAD).toFixed(1)} Q${w / 2} ${(GLOW_PAD - d).toFixed(1)} ${w} ${(d + GLOW_PAD).toFixed(1)}`
