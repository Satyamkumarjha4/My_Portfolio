import { useEffect } from "react"
import { PINNED } from "../components/line/query"
import { decideSnap, NEAR, settleTarget, type SnapDecision, type SnapInput } from "../utils/snap"
import { absorbing, gliding, glideTo, headerHeight, prefersReducedMotion, sectionY, stopAbsorbing } from "../utils/glide"

// A wheel event this long after the previous one starts a new gesture.
const FRESH_MS = 220
// A touch has to move this far before it counts as a swipe.
const SWIPE_PX = 28
// A resize (a window dragged, a phone or tablet turned) is over after this pause.
const RESIZE_MS = 200
// A phone's fling that comes to rest between the journey and the toolkit settles after this pause…
const SETTLE_MS = 140
// …with a shorter glide.
const SETTLE_GLIDE_MS = 380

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

// The page as decideSnap needs it, or null when the sections are not there.
const read = (dir: 1 | -1, delta: number, fresh: boolean, target: EventTarget | null): SnapInput | null => {
  const J = sectionY("journey")
  const T = sectionY("toolkit")
  if (J === null || T === null) return null
  const list = timeline()
  const oneScreen = window.matchMedia(PINNED).matches
  return {
    y: window.scrollY,
    J,
    T,
    viewportH: window.innerHeight,
    headerH: headerHeight(),
    dir,
    delta,
    fresh,
    oneScreen,
    listAtTop: !oneScreen || !list || list.scrollTop <= 1,
    listAtEnd: !oneScreen || !list || list.scrollTop + list.clientHeight >= list.scrollHeight - 2,
    pointerInList: !!list && target instanceof Node && list.contains(target),
    innerScrollerCanMove: innerCan(target, dir, list),
  }
}

const wheelPixels = (e: WheelEvent) => e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1)

const ownsKeys = (el: Element | null) => !!el?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")
const presses = (el: Element | null) => !!el?.closest("button, a, summary, [role='button']")

// The hero ↔ journey ↔ toolkit snaps of the home page (utils/snap.ts decides, utils/glide.ts moves).
// Wheel, touch and the scroll keys; Tab is never touched, and keys typed into a field are left alone.
export function useSectionSnap(): void {
  useEffect(() => {
    let lastWheel = 0
    let touchY: number | null = null
    // The page's scroll offset when the finger went down. The page scrolls natively with the finger
    // until the swipe is long enough to decide, so the decision is made from where it began.
    let touchScrollY = 0
    let touching = false
    let settle = 0

    const apply = (d: SnapDecision, e: Event): void => {
      if (d === null) return
      if (e.cancelable) e.preventDefault()
      if (d === "swallow") return
      if (typeof d === "object") {
        const list = timeline()
        if (list) list.scrollTop += d.list
        return
      }
      glideTo(d)
    }

    const onWheel = (e: WheelEvent) => {
      const now = performance.now()
      const fresh = now - lastWheel > FRESH_MS
      lastWheel = now
      if (e.ctrlKey) return // pinch zoom
      if (gliding()) return e.preventDefault()
      if (absorbing()) {
        if (!fresh) return e.preventDefault()
        stopAbsorbing()
      }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const delta = wheelPixels(e)
      if (Math.abs(delta) < 3) return
      const input = read(delta > 0 ? 1 : -1, delta, fresh, e.target)
      if (input) apply(decideSnap(input), e)
    }

    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? null
      touchScrollY = window.scrollY
      touching = true
      stopAbsorbing()
    }
    const onTouchMove = (e: TouchEvent) => {
      if (gliding()) {
        if (e.cancelable) e.preventDefault()
        return
      }
      if (touchY === null) return
      const dy = touchY - (e.touches[0]?.clientY ?? touchY)
      if (Math.abs(dy) < SWIPE_PX) return
      const input = read(dy > 0 ? 1 : -1, dy, true, e.target)
      touchY = null // one decision per swipe
      if (!input) return
      const d = decideSnap({ ...input, y: touchScrollY })
      if (typeof d !== "number") return // the finger scrolls natively
      if (e.cancelable) e.preventDefault()
      glideTo(d)
    }
    const onTouchEnd = () => {
      touching = false
      touchY = null
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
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

    // The section the page rests on (its top under the top bar), so a resize can keep it there: the
    // hero's height and the journey's layout change with the window, and the page would otherwise
    // be left between two sections.
    type Resting = "journey" | "toolkit" | null
    let resting: Resting = null
    const remember = () => {
      const y = window.scrollY
      const at = (id: "journey" | "toolkit") => {
        const p = sectionY(id)
        return p !== null && Math.abs(y - p) <= NEAR
      }
      resting = at("journey") ? "journey" : at("toolkit") ? "toolkit" : null
    }
    let resizing = 0
    let held: Resting = null
    const onResize = () => {
      if (!resizing) held = resting // where the page rested before the window began to change
      window.clearTimeout(resizing)
      resizing = window.setTimeout(() => {
        resizing = 0
        if (held && !gliding()) {
          const y = sectionY(held)
          if (y !== null && Math.abs(window.scrollY - y) > NEAR) window.scrollTo(0, y)
        }
        remember()
      }, RESIZE_MS)
    }

    // Phones: a fling that coasts into the gap between the journey's end and the toolkit settles.
    const onScroll = () => {
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        if (resizing || gliding()) return
        remember()
        if (touching || window.matchMedia(PINNED).matches) return
        const T = sectionY("toolkit")
        if (T === null) return
        const to = settleTarget({ y: window.scrollY, T, viewportH: window.innerHeight, headerH: headerHeight() })
        if (to !== null && Math.abs(to - window.scrollY) > NEAR) glideTo(to, SETTLE_GLIDE_MS)
      }, SETTLE_MS)
    }

    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    window.addEventListener("touchend", onTouchEnd, { passive: true })
    window.addEventListener("touchcancel", onTouchEnd, { passive: true })
    window.addEventListener("keydown", onKey)
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    remember()
    return () => {
      window.clearTimeout(settle)
      window.clearTimeout(resizing)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
      window.removeEventListener("touchcancel", onTouchEnd)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("scroll", onScroll)
    }
  }, [])
}
