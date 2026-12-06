import { smooth } from "./smoothScroll"

// The page's glide between the hero and "My journey", and to a section from a link or Back to the
// top: 600ms, ease-in-out (cubic). With Lenis running (utils/smoothScroll.ts, a wheel or trackpad)
// it is Lenis's own scrollTo, locked against the wheel until it lands, so the two never fight;
// otherwise one requestAnimationFrame step at a time. While it runs every scroll input is ignored
// (hooks/useSectionSnap.ts asks `gliding()`), and after it ends the rest of the gesture is
// swallowed (`absorbing()`), so a trackpad's momentum cannot start a second one. People who ask
// for less motion jump at once.

export const GLIDE_MS = 600

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

let running = false
let absorb = false
let frame = 0
let watchdog = 0

export const gliding = (): boolean => running
export const absorbing = (): boolean => absorb
export const stopAbsorbing = (): void => {
  absorb = false
}

export const maxScroll = (): number => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

// The top bar's height: it sticks to the top of the window, so a section's place is its top minus
// this. TopBar measures it into --topbar-h (the open phone menu aside), which the CSS heights use too.
export const headerHeight = (): number => {
  const root = document.documentElement
  const value = root.style.getPropertyValue("--topbar-h") || getComputedStyle(root).getPropertyValue("--topbar-h")
  return parseFloat(value) || 0
}

// Where the window is scrolled to show a section of the home page under the top bar. The hero is
// the top of the page; the terminus (behind the page, see Home) is its very end.
export const sectionY = (id: string): number | null => {
  if (id === "top") return 0
  if (id === "terminus") return maxScroll()
  const el = document.getElementById(id)
  if (!el) return null
  return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - headerHeight()))
}

export const glideTo = (y: number, ms = GLIDE_MS, reduced = prefersReducedMotion()): void => {
  const target = Math.max(0, Math.min(maxScroll(), Math.round(y)))
  const lenis = smooth()
  cancelAnimationFrame(frame)
  window.clearTimeout(watchdog)
  const done = () => {
    window.clearTimeout(watchdog)
    running = false
    absorb = true
  }
  if (reduced || typeof requestAnimationFrame === "undefined") {
    window.scrollTo({ top: target, behavior: "instant" })
    lenis?.scrollTo(target, { immediate: true, force: true })
    done()
    return
  }
  running = true
  // Should anything cut the glide short (Lenis stopped by the menu), the wheel is not held for long.
  watchdog = window.setTimeout(done, ms + 250)
  if (lenis) {
    lenis.scrollTo(target, { duration: ms / 1000, easing: easeInOutCubic, lock: true, force: true, onComplete: done })
    return
  }
  const from = window.scrollY
  const start = performance.now()
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / ms)
    window.scrollTo({ top: from + (target - from) * easeInOutCubic(p), behavior: "instant" })
    if (p < 1) frame = requestAnimationFrame(step)
    else done()
  }
  frame = requestAnimationFrame(step)
}
