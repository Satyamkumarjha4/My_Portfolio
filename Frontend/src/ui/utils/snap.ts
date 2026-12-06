// Where a scroll gesture on the home page goes: the hero and "My journey" glide to one another;
// from the journey down, through the toolkit and on to the footer, the page scrolls as usual (with
// Lenis on a wheel, utils/smoothScroll.ts), and back up the same way. Pure, so every rule can be
// tested (snap.test.ts); hooks/useSectionSnap.ts feeds it the page and carries out the answer.
//
// Positions are window scroll offsets: J is the journey's top minus the sticky top bar, so the
// section sits right under it.
//
// "One screen" (oneScreen: at least 768 wide and 640 tall, the `pin` layout): the journey is one
// window tall and its timeline list scrolls by itself. At J, a gesture over the list scrolls it, and
// the scroll keys drive it wherever focus is; at the list's end the page goes on.
// Otherwise (phones, short windows) the journey is a normal section.

export interface SnapInput {
  y: number // the window's scroll offset (where Lenis is heading, while it eases)
  J: number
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
// list by that much instead of the page; null: the page (or the box under the pointer) scrolls.
export type SnapDecision = number | "swallow" | { list: number } | null

// How close counts as "at" a place, in px.
export const NEAR = 4

export const decideSnap = (s: SnapInput): SnapDecision => {
  const { y, J, dir, delta, fresh, oneScreen } = s
  const at = (p: number) => Math.abs(y - p) <= NEAR

  // A list under the pointer (the toolkit's columns) scrolls first.
  if (s.innerScrollerCanMove && !s.pointerInList) return null

  // Hero → journey.
  if (dir > 0 && y < J - NEAR) return J

  // At the journey (its top under the top bar).
  if (at(J)) {
    // One screen: the timeline moves first, by the keys from anywhere, or the wheel over it.
    if (oneScreen) {
      const listCanMove = dir > 0 ? !s.listAtEnd : !s.listAtTop
      if (listCanMove && s.byKey) return { list: delta }
      if (listCanMove && s.pointerInList) return null
    }
    // Up: a fresh gesture glides to the hero; the tail of the one that brought the page here is
    // swallowed. Down: the page goes on into the toolkit.
    if (dir < 0) return fresh ? 0 : "swallow"
    return null
  }

  // Coming up through the journey: stop at its top before the hero.
  if (dir < 0 && y > J + NEAR && y + delta < J) return J

  // Up inside the hero: all the way to the top.
  if (dir < 0 && y > 2 && y < J - NEAR) return 0

  return null
}
