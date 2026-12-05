import { useEffect } from "react"
import { glideTo, isGliding, prefersReducedMotion } from "../utils/scrollToSection"

// The snap between the hero and "My journey", and only there. The visitor never rests between them:
//   - in the hero, a small scroll down (wheel, trackpad, a clear swipe, Space / Page Down / Down)
//     glides the page until the journey's top is at the top of the window;
//   - at the journey's top, with its timeline at its own top, a small scroll up glides back to the
//     hero;
//   - stopped anywhere between the two (a scrollbar drag, a fling that ran out), the page goes to
//     the nearer one (to the hero when keyboard focus is in it).
// Everywhere else scrolling is untouched: inside the timeline, between the journey and the
// toolkit, below. Input is ignored while the page glides (and the rest of the same wheel gesture,
// so a trackpad's momentum does not carry on into the timeline). Tab is never intercepted. For
// people who ask for less motion the page jumps instead of gliding.
//
// A hero taller than the window (a phone, a short screen) scrolls normally until its bottom is in
// view: only then does the next scroll down snap, and the snap up lands there.

// Where the page is, for the snap: `y` the scroll position, `journey` the journey's top on the page,
// `view` the window's height.
export interface SnapPlace {
  y: number
  journey: number
  view: number
}

export type SnapZone = "hero" | "journey-top" | "between" | null

// Positions within this of a target count as there.
const NEAR = 2

// The top of the snapping part of the hero: where its bottom meets the bottom of the window.
export const heroSnapTop = ({ journey, view }: SnapPlace): number => {
  const top = Math.max(0, journey - view)
  // A hero barely taller than the window: its top.
  return top <= 80 ? 0 : top
}

export const snapZone = (p: SnapPlace): SnapZone => {
  const hero = heroSnapTop(p)
  if (Math.abs(p.y - p.journey) <= NEAR) return "journey-top"
  if (p.y >= hero - NEAR && p.y < p.journey - NEAR) return Math.abs(p.y - hero) <= NEAR ? "hero" : "between"
  return null
}

// What a scroll in `direction` does from `p`: the position to glide to, or null (scroll as usual).
// `listAtTop`: the journey's own timeline is scrolled to its top (or does not scroll by itself).
export const snapTarget = (p: SnapPlace, direction: "up" | "down", listAtTop = true): number | null => {
  const zone = snapZone(p)
  if ((zone === "hero" || zone === "between") && direction === "down") return p.journey
  if (zone === "between" && direction === "up") return heroSnapTop(p)
  if (zone === "journey-top" && direction === "up" && listAtTop) return heroSnapTop(p)
  return null
}

// Where a stop between the two goes: the nearer one, or the hero when focus is in it.
export const settleTarget = (p: SnapPlace, focusInHero: boolean): number | null => {
  if (snapZone(p) !== "between") return null
  const hero = heroSnapTop(p)
  if (focusInHero) return hero
  return p.y - hero < p.journey - p.y ? hero : p.journey
}

// A wheel gesture ends after this long without an event; a swipe must cover this much to count.
const GESTURE_GAP_MS = 160
const TAIL_MAX_MS = 1200
const SWIPE_MIN = 40
const FLICK_MIN = 16
const FLICK_SPEED = 0.6 // px per ms

const DOWN_KEYS = new Set(["PageDown", "ArrowDown", " "])
const UP_KEYS = new Set(["PageUp", "ArrowUp"])
// Keys there do their own thing (Space presses a button, arrows move in a field).
const OWN_KEYS = 'input, textarea, select, button, summary, [contenteditable=""], [contenteditable="true"], [role="button"], [role="slider"], [role="listbox"], [role="menu"]'

export function useHeroSnap(enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    const journeyEl = () => document.getElementById("journey")
    const place = (): SnapPlace | null => {
      const el = journeyEl()
      return el ? { y: window.scrollY, journey: el.getBoundingClientRect().top + window.scrollY, view: window.innerHeight } : null
    }
    // The journey's own scrolling timeline, when it has one (pinned).
    const list = () => {
      const el = document.querySelector<HTMLElement>("#journey [data-line-scroll]")
      return el && el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== "visible" ? el : null
    }
    const listAtTop = () => (list()?.scrollTop ?? 0) <= 0

    let gestureAt = 0 // when the current wheel gesture's last event came
    let gestureListAtTop = true // whether the timeline was at its top when the gesture began
    let swallowUntil = 0 // the rest of a gesture that snapped is ignored until then
    let wheelSum = 0

    const go = (target: number) => {
      const started = performance.now()
      swallowUntil = started + TAIL_MAX_MS
      void glideTo(target, prefersReducedMotion())
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return // pinch zoom, or someone else's
      const now = performance.now()
      const newGesture = now - gestureAt > GESTURE_GAP_MS
      gestureAt = now
      if (isGliding()) {
        e.preventDefault()
        return
      }
      if (!newGesture && now < swallowUntil) {
        e.preventDefault()
        return
      }
      swallowUntil = 0
      if (newGesture) {
        wheelSum = 0
        gestureListAtTop = listAtTop()
      }
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
      if (Math.abs(dy) < Math.abs(e.deltaX)) return
      const p = place()
      if (!p) return
      const target = snapTarget(p, dy > 0 ? "down" : "up", gestureListAtTop && listAtTop())
      if (target === null) return
      // The page does not creep; a few pixels of intent are enough to go.
      e.preventDefault()
      wheelSum += Math.abs(dy)
      if (wheelSum >= 4) go(target)
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      const down = DOWN_KEYS.has(e.key) && !(e.key === " " && e.shiftKey)
      const up = UP_KEYS.has(e.key) || (e.key === " " && e.shiftKey)
      if (!down && !up) return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest(OWN_KEYS)) return
      if (isGliding()) {
        e.preventDefault()
        return
      }
      const p = place()
      if (!p) return
      // Up from inside the timeline only once it is at its top (elsewhere the key scrolls the page).
      const inList = !!t && !!list()?.contains(t)
      const target = snapTarget(p, down ? "down" : "up", inList ? listAtTop() : true)
      if (target === null) return
      e.preventDefault()
      go(target)
    }

    // Touch: the first move decides. A vertical move in the snapping direction is held (the page
    // does not follow the finger) and, if it is a clear swipe, snaps on release; anything else
    // scrolls as usual.
    let touch: { x: number; y: number; t: number; target: number | null; held: boolean; decided: boolean; dy: number } | null = null
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        touch = null
        return
      }
      const p0 = e.touches[0]
      touch = { x: p0.clientX, y: p0.clientY, t: performance.now(), target: null, held: false, decided: false, dy: 0 }
    }
    const onTouchMove = (e: TouchEvent) => {
      if (!touch || e.touches.length !== 1) return
      if (isGliding()) {
        if (e.cancelable) e.preventDefault()
        return
      }
      const p0 = e.touches[0]
      const dx = touch.x - p0.clientX
      touch.dy = touch.y - p0.clientY // > 0: the finger goes up, the page would scroll down
      if (!touch.decided) {
        if (touch.dy === 0 && dx === 0) return
        touch.decided = true
        const p = place()
        const vertical = Math.abs(touch.dy) > Math.abs(dx)
        touch.target = p && vertical ? snapTarget(p, touch.dy > 0 ? "down" : "up", listAtTop()) : null
        touch.held = touch.target !== null && e.cancelable
      }
      if (touch.held) e.preventDefault()
    }
    const onTouchEnd = () => {
      const t = touch
      touch = null
      if (!t?.held || t.target === null) return
      const ms = Math.max(1, performance.now() - t.t)
      const swipe = Math.abs(t.dy) >= SWIPE_MIN || (Math.abs(t.dy) >= FLICK_MIN && Math.abs(t.dy) / ms >= FLICK_SPEED)
      if (swipe) go(t.target)
    }

    // A stop between the two (a scrollbar drag, a fling that ran out, a restored position).
    let settleTimer = 0
    const settle = () => {
      if (isGliding() || touch) return
      const p = place()
      if (!p) return
      const hero = document.getElementById("top")
      const target = settleTarget(p, !!hero && hero.contains(document.activeElement) && document.activeElement !== document.body)
      if (target !== null) go(target)
    }
    const hasScrollEnd = "onscrollend" in window
    const onScroll = () => {
      window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(settle, 180)
    }

    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("keydown", onKey)
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    window.addEventListener("touchend", onTouchEnd, { passive: true })
    window.addEventListener("touchcancel", onTouchEnd, { passive: true })
    if (hasScrollEnd) window.addEventListener("scrollend", settle)
    else window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.clearTimeout(settleTimer)
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
      window.removeEventListener("touchcancel", onTouchEnd)
      window.removeEventListener("scrollend", settle)
      window.removeEventListener("scroll", onScroll)
    }
  }, [enabled])
}
