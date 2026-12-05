// Where a scroll gesture on the home page goes: the hero, "My journey" and "My toolkit" snap to one
// another; below the toolkit's top the page scrolls as usual. Pure, so every rule can be tested
// (snap.test.ts); hooks/useSectionSnap.ts feeds it the page and carries out the answer.
//
// Positions are window scroll offsets: J and T are the journey's and the toolkit's tops minus the
// sticky top bar, so the section sits right under it.
//
// "One screen" (oneScreen: at least 768 wide and 640 tall, the `pin` layout): the journey is one
// window tall and only its timeline list scrolls. At J a gesture over the list scrolls it (and at
// its ends goes on to the next place); a gesture anywhere else on the journey goes straight on.
// The scroll keys drive the list wherever focus is.
// Otherwise (phones, short windows) the journey is a normal section, and E is where its last row
// meets the bottom of the window.

export interface SnapInput {
  y: number // the window's scroll offset
  J: number
  T: number
  viewportH: number
  headerH: number
  dir: 1 | -1 // 1 = down
  delta: number // how far the gesture would scroll the page, signed
  fresh: boolean // a new gesture, not the tail (momentum) of the one that started a glide
  oneScreen: boolean
  listAtTop: boolean // the journey's timeline list (one-screen layout)
  listAtEnd: boolean
  pointerInList: boolean // the gesture happens over that list (it then scrolls itself)
  byKey?: boolean // a scroll key, not the wheel or a finger: it drives the list from anywhere
  innerScrollerCanMove: boolean // a scrolling box under the pointer (not the timeline) can still move this way
}

// A place to glide to; "swallow": do nothing and keep the page still; {list}: scroll the timeline
// list by that much instead of the page; null: let the browser scroll.
export type SnapDecision = number | "swallow" | { list: number } | null

// How close counts as "at" a place, in px.
export const NEAR = 4

export const decideSnap = (s: SnapInput): SnapDecision => {
  const { y, J, T, dir, delta, fresh, oneScreen } = s
  const at = (p: number) => Math.abs(y - p) <= NEAR
  // The journey's last row at the bottom of the window (only meaningful when it is a normal section).
  const E = T - (s.viewportH - s.headerH)

  // A list inside the toolkit (its groups, its results) scrolls first.
  if (s.innerScrollerCanMove && !s.pointerInList && y >= T - NEAR) return null

  // Hero → journey.
  if (dir > 0 && y < J - NEAR) return J

  // One screen, at the journey: over the timeline the list scrolls until its end (top, going up);
  // past that, or anywhere outside it, a fresh gesture goes on to the toolkit (the hero, going up).
  if (oneScreen && at(J)) {
    const listCanMove = dir > 0 ? !s.listAtEnd : !s.listAtTop
    if (listCanMove && s.byKey) return { list: delta }
    if (listCanMove && s.pointerInList) return null
    if (!fresh) return "swallow"
    return dir > 0 ? T : 0
  }

  // Phone or short window: the journey scrolls with the page; from its end, on to the toolkit.
  if (!oneScreen && dir > 0 && y >= J - NEAR && y < T - NEAR) {
    if (y >= E - NEAR) return fresh ? T : "swallow"
    return null
  }

  // Stuck between the journey and the toolkit (a resize, a link): to the side the gesture points to.
  if (oneScreen && y > J + NEAR && y < T - NEAR) return dir > 0 ? T : J

  // At the toolkit's top, going up: back to the journey (its list stays where it was), or to the
  // journey's end on a phone.
  if (dir < 0 && at(T)) {
    if (s.innerScrollerCanMove) return null
    if (!fresh) return "swallow"
    return oneScreen ? J : Math.max(J, E)
  }

  // Coming up from below the toolkit: stop at its top first.
  if (dir < 0 && y > T + NEAR && y + delta < T && !s.innerScrollerCanMove) return T

  // Coming up through the journey on a phone: stop at its top before the hero.
  if (dir < 0 && !oneScreen && y > J + NEAR && y + delta < J) return J

  // Up inside the hero: all the way to the top.
  if (dir < 0 && y > 2 && y < J - NEAR) return 0

  // Up at the journey's top on a phone: the hero.
  if (dir < 0 && !oneScreen && at(J)) return fresh ? 0 : "swallow"

  return null
}

// Where a phone's fling that came to rest between the journey's end and the toolkit settles: the
// nearer of the two, or null when it rests anywhere else.
export const settleTarget = ({ y, T, viewportH, headerH }: Pick<SnapInput, "y" | "T" | "viewportH" | "headerH">): number | null => {
  const E = T - (viewportH - headerH)
  if (y > E + 8 && y < T - 8) return y - E > (T - E) / 2 ? T : E
  return null
}
