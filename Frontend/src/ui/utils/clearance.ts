// How far the floating "Back to the top" button (components/shell/BackToTop.tsx) rises so it covers
// nothing: given where it rests and the boxes it must not cover (links, buttons, tiles, lines of
// text), the smallest lift that leaves `gap` px of room on every side, or `max` if no such place is
// within reach. Pure, so it can be tested (clearance.test.ts).

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export const liftToClear = (rest: Box, obstacles: readonly Box[], gap: number, max: number): number => {
  let lift = 0
  // Each round moves the button above everything it touches; there are at most as many rounds as boxes.
  for (let round = 0; round <= obstacles.length; round++) {
    const top = rest.top - lift - gap
    const bottom = rest.bottom - lift + gap
    const hits = obstacles.filter((o) => o.right > rest.left - gap && o.left < rest.right + gap && o.bottom > top && o.top < bottom)
    if (hits.length === 0) return lift
    lift = Math.max(lift, ...hits.map((o) => rest.bottom - o.top + gap))
    if (lift >= max) return max
  }
  return Math.min(lift, max)
}
