import type Lenis from "lenis"

// The page's scroll engine on a wheel or trackpad: Lenis eases the window's scroll toward where the
// wheel points. A finger scrolls natively (no syncTouch): phones and tablets get no Lenis at all,
// and nor does anyone who asks for less motion. Everything that reads the scroll (the footer's
// reveal, the top bar, Back to the top) reads window.scrollY and the scroll event as before:
// Lenis moves the real scroll position one frame at a time.
//
// One instance for the whole app, one rAF loop (Lenis's own, autoRaf). Started by the app (App.tsx),
// destroyed on unmount and when this module is hot-replaced. Lenis is its own chunk, loaded after
// the page: phones and people who ask for less motion never download it.
//
// Inner scrollers (the timeline, a case file's sheet, the menu) carry data-lenis-prevent: the wheel
// scrolls them natively. A wheel event something else has already handled (preventDefault: the
// hero ↔ journey glide in hooks/useSectionSnap.ts) is left alone.

let lenis: Lenis | null = null
// Why the page may not scroll now (the menu, a dialog): Lenis stops while any is set.
const locks = new Set<string>()

const canSmooth = (): boolean => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  // A mouse or trackpad (a laptop with a touch screen too); not a phone or tablet.
  return window.matchMedia("(any-pointer: fine)").matches || window.matchMedia("(any-hover: hover)").matches
}

// The running instance, or null (touch only, less motion, not started yet).
export const smooth = (): Lenis | null => lenis

export const startSmoothScroll = (): (() => void) => {
  if (lenis || !canSmooth()) return () => undefined
  let instance: Lenis | null = null
  let cancelled = false
  void import("lenis").then(({ default: LenisClass }) => {
    if (cancelled || lenis) return
    instance = new LenisClass({
      autoRaf: true,
      smoothWheel: true,
      syncTouch: false,
      // The page's height changes as the footer, the toolkit and fonts settle: measured each time,
      // not on a 250ms delay, so a scroll to the end is never cut short.
      naiveDimensions: true,
      // A link to another page drops whatever is still coasting.
      stopInertiaOnNavigate: true,
      // Not a wheel event something else handled, nor one on a page that does not scroll (a case
      // file in a tall window, html.casefile-open; the lock below).
      virtualScroll: ({ event }) => !event.defaultPrevented && getComputedStyle(document.documentElement).overflowY !== "hidden",
    })
    lenis = instance
    if (locks.size) instance.stop()
  })
  return () => {
    cancelled = true
    instance?.destroy()
    if (lenis === instance) lenis = null
  }
}

// Holds the page still (the menu, a dialog): Lenis stops and <html data-scroll-locked> hides the
// overflow, keeping the scrollbar's room (="gutter") so nothing moves sideways (index.css).
export const lockScroll = (reason: string): void => {
  const root = document.documentElement
  // Room is kept only for a scrollbar that takes room (not an overlay one, as on phones).
  if (!locks.size) root.setAttribute("data-scroll-locked", window.innerWidth > root.clientWidth ? "gutter" : "")
  locks.add(reason)
  lenis?.stop()
}

export const unlockScroll = (reason: string): void => {
  locks.delete(reason)
  if (locks.size) return
  document.documentElement.removeAttribute("data-scroll-locked")
  lenis?.start()
}

export const scrollLocked = (): boolean => locks.size > 0

// An instant scroll (Back and Forward, a deep link) that Lenis does not then ease away from.
export const jumpTo = (y: number): void => {
  window.scrollTo(0, y)
  syncSmooth()
}

// After a native instant scroll (scrollIntoView): Lenis takes the new place as its own.
export const syncSmooth = (): void => {
  lenis?.scrollTo(window.scrollY, { immediate: true, force: true })
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    lenis?.destroy()
    lenis = null
  })
}
