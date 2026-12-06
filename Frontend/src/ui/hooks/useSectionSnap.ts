import { useEffect } from "react"
import { PINNED } from "../components/line/query"
import { decideSnap, NEAR, type SnapInput } from "../utils/snap"
import { absorbing, gliding, glideTo, prefersReducedMotion, sectionY, stopAbsorbing } from "../utils/glide"
import { scrollLocked, smooth } from "../utils/smoothScroll"

// A wheel event this long after the previous one starts a new gesture.
const FRESH_MS = 220
// A touch has to move this far before it counts as a swipe.
const SWIPE_PX = 28
// A touch that has moved this far more sideways than up or down is a sideways swipe (a row of
// chips): left to the browser, whatever it does after.
const SIDEWAYS_PX = 8
// A resize (a window dragged, a phone or tablet turned) is over after this pause.
const RESIZE_MS = 200

const timeline = () => document.querySelector<HTMLElement>("[data-line-scroll]")

// Can a scrolling box under `target` (not the timeline, which decideSnap handles itself) still
// move in direction `dir`?
const innerCan = (target: EventTarget | null, dir: 1 | -1, list: HTMLElement | null): boolean => {
  for (let el = target instanceof Element ? target : null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el === list) continue
    const o = getComputedStyle(el).overflowY
    if ((o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight + 1) {
      if (dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true
    }
  }
  return false
}

// Can the timeline still scroll this way (the one-screen layout, where it scrolls by itself)?
const listCan = (list: HTMLElement | null, dir: 1 | -1): boolean => {
  if (!list || !window.matchMedia(PINNED).matches) return false
  return dir > 0 ? list.scrollTop + list.clientHeight < list.scrollHeight - 2 : list.scrollTop > 1
}

// Can an element scroll by itself in direction `dir`?
const boxCan = (el: HTMLElement, dir: 1 | -1): boolean => {
  const o = getComputedStyle(el).overflowY
  if ((o !== "auto" && o !== "scroll") || el.scrollHeight <= el.clientHeight + 1) return false
  return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0
}

// The page as decideSnap needs it, or null when the journey is not there. With Lenis easing the
// wheel, `y` is where it is heading, so a fast wheel up is seen crossing the journey's top.
const read = (dir: 1 | -1, delta: number, fresh: boolean, target: EventTarget | null): SnapInput | null => {
  const J = sectionY("journey")
  if (J === null) return null
  const list = timeline()
  const oneScreen = window.matchMedia(PINNED).matches
  const lenis = smooth()
  return {
    y: lenis && lenis.isScrolling === "smooth" ? lenis.targetScroll : window.scrollY,
    J,
    dir,
    delta,
    fresh,
    oneScreen,
    listAtTop: !listCan(list, -1),
    listAtEnd: !listCan(list, 1),
    pointerInList: !!list && target instanceof Node && list.contains(target),
    innerScrollerCanMove: innerCan(target, dir, list),
  }
}

const wheelPixels = (e: WheelEvent) => e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1)

const ownsKeys = (el: Element | null) => !!el?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")
const presses = (el: Element | null) => !!el?.closest("button, a, summary, [role='button']")

// The hero ↔ journey glides of the home page (utils/snap.ts decides, utils/glide.ts moves). Wheel,
// touch and the scroll keys; Tab is never touched, and keys typed into a field are left alone.
// From the journey down the page scrolls freely: Lenis on a wheel (utils/smoothScroll.ts), the
// browser for a finger or the keys.
export function useSectionSnap(): void {
  useEffect(() => {
    let lastWheel = 0
    let touchY: number | null = null
    let touchX = 0
    // The page's scroll offset when the finger went down. The page scrolls natively with the finger
    // until the swipe is long enough to decide, so the decision is made from where it began.
    let touchScrollY = 0

    // Capture, on the window: before Lenis (which listens on the window too) sees the event. Whatever
    // is handled here is preventDefault-ed, and Lenis leaves it alone.
    const onWheel = (e: WheelEvent) => {
      const now = performance.now()
      const fresh = now - lastWheel > FRESH_MS
      lastWheel = now
      if (e.ctrlKey || scrollLocked()) return // pinch zoom; the menu or a dialog holds the page
      if (gliding()) return e.preventDefault()
      if (absorbing()) {
        if (!fresh) return e.preventDefault()
        stopAbsorbing()
      }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const delta = wheelPixels(e)
      if (Math.abs(delta) < 3) return
      const dir = delta > 0 ? 1 : -1
      const input = read(dir, delta, fresh, e.target)
      if (!input) return
      const d = decideSnap(input)
      if (d === "swallow") return e.preventDefault()
      if (typeof d === "number") {
        e.preventDefault()
        glideTo(d)
        return
      }
      // Over an inner scroller Lenis leaves alone (data-lenis-prevent: the timeline, a toolkit
      // column) that cannot move further this way: it does not pass the wheel on (overscroll-behavior:
      // contain), so the page goes on from here, eased by Lenis when it runs.
      const box = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-lenis-prevent]") : null
      if (box && !boxCan(box, dir)) {
        e.preventDefault()
        const lenis = smooth()
        if (lenis) lenis.scrollTo(lenis.targetScroll + delta, { programmatic: false })
        else window.scrollBy({ top: delta, behavior: "instant" })
      }
    }

    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? null
      touchX = e.touches[0]?.clientX ?? 0
      touchScrollY = window.scrollY
      stopAbsorbing()
    }
    const onTouchMove = (e: TouchEvent) => {
      if (gliding()) {
        if (e.cancelable) e.preventDefault()
        return
      }
      if (touchY === null) return
      const dy = touchY - (e.touches[0]?.clientY ?? touchY)
      const dx = touchX - (e.touches[0]?.clientX ?? touchX)
      // Sideways (a chip row swiped with a little drift): not a page gesture at all. Deciding it
      // as one cancelled the swipe and glided the page away from the row.
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) >= SIDEWAYS_PX) {
        touchY = null
        return
      }
      if (Math.abs(dy) < SWIPE_PX || Math.abs(dx) > Math.abs(dy)) return
      const input = read(dy > 0 ? 1 : -1, dy, true, e.target)
      touchY = null // one decision per swipe
      if (!input) return
      const d = decideSnap({ ...input, y: touchScrollY })
      if (typeof d !== "number") return // the finger scrolls natively
      if (e.cancelable) e.preventDefault()
      glideTo(d)
    }
    const onTouchEnd = () => {
      touchY = null
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || scrollLocked()) return
      const target = e.target instanceof Element ? e.target : null
      if (ownsKeys(target)) return
      const space = e.key === " " && !presses(target)
      const down = e.key === "PageDown" || e.key === "ArrowDown" || (space && !e.shiftKey)
      const up = e.key === "PageUp" || e.key === "ArrowUp" || (space && e.shiftKey)
      if (!down && !up) return
      if (gliding()) return e.preventDefault()
      const dir = down ? 1 : -1
      const big = e.key !== "ArrowDown" && e.key !== "ArrowUp"
      const list = timeline()
      const input = read(dir, (big ? window.innerHeight * 0.85 : 90) * dir, true, target)
      if (!input) return
      const d = decideSnap({ ...input, pointerInList: false, byKey: true })
      if (d === null || d === "swallow") return
      e.preventDefault()
      if (typeof d === "object") {
        list?.scrollBy({ top: (big ? list.clientHeight * 0.85 : 90) * dir, behavior: prefersReducedMotion() ? "auto" : "smooth" })
        return
      }
      glideTo(d)
    }

    // A resize (the hero's height and the journey's layout change with the window) keeps the page
    // on the journey if it rested there, rather than leaving it part way into the hero.
    let resting = false
    const remember = () => {
      const J = sectionY("journey")
      resting = J !== null && Math.abs(window.scrollY - J) <= NEAR
    }
    let resizing = 0
    let held = false
    const onResize = () => {
      if (!resizing) held = resting // where the page rested before the window began to change
      window.clearTimeout(resizing)
      resizing = window.setTimeout(() => {
        resizing = 0
        if (held && !gliding()) {
          const J = sectionY("journey")
          if (J !== null && Math.abs(window.scrollY - J) > NEAR) glideTo(J, 0, true)
        }
        remember()
      }, RESIZE_MS)
    }
    const onScroll = () => {
      if (!resizing) remember()
    }

    window.addEventListener("wheel", onWheel, { passive: false, capture: true })
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    window.addEventListener("touchend", onTouchEnd, { passive: true })
    window.addEventListener("touchcancel", onTouchEnd, { passive: true })
    window.addEventListener("keydown", onKey)
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    remember()
    return () => {
      window.clearTimeout(resizing)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("wheel", onWheel, { capture: true })
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
      window.removeEventListener("touchcancel", onTouchEnd)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("scroll", onScroll)
    }
  }, [])
}
