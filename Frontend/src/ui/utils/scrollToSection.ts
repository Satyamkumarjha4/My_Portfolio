export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

// How long the page takes to glide between the hero and "My journey" (hooks/useHeroSnap.ts and the
// links to #journey), in ms.
export const GLIDE_MS = 550

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

let gliding = false
// True while the page glides: the snap ignores input meanwhile.
export const isGliding = (): boolean => gliding

const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)

// Scrolls the window to `top` (a number, or a function asked again on every frame, in case the
// page moves meanwhile) over GLIDE_MS, or at once for people who ask for less motion.
export const glideTo = (top: number | (() => number), reduced = prefersReducedMotion()): Promise<void> => {
  const target = () => Math.min(maxScroll(), Math.max(0, typeof top === "function" ? top() : top))
  const from = window.scrollY
  if (reduced || typeof requestAnimationFrame === "undefined" || Math.abs(target() - from) < 1) {
    window.scrollTo({ top: target(), behavior: "instant" })
    return Promise.resolve()
  }
  gliding = true
  return new Promise((resolve) => {
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / GLIDE_MS)
      window.scrollTo({ top: from + (target() - from) * easeInOut(t), behavior: "instant" })
      if (t < 1) requestAnimationFrame(step)
      else {
        gliding = false
        resolve()
      }
    }
    requestAnimationFrame(step)
  })
}

// Where the window is scrolled to show a section of the home page: its top at the top of the
// window. The hero ("top") is the top of the page, top bar included. Where the terminus sits behind
// the page (Home, "the footer reveal"), held at the bottom of the window, its place is the end of
// the page, where it is all uncovered.
export const sectionTop = (el: HTMLElement): number => {
  if (el.id === "top") return 0
  if (getComputedStyle(el).position === "sticky") return maxScroll()
  return Math.min(maxScroll(), el.getBoundingClientRect().top + window.scrollY)
}

// Scrolls to a section of the current page the way a tab click should: smooth (instant for
// people who asked for less motion), keeps the URL shareable (#id) without adding a history
// entry, and moves keyboard focus to the section's heading. Returns false when there is no such
// element, so the caller can fall back to a normal navigation.
export const scrollToSection = (id: string): boolean => {
  const target = document.getElementById(id)
  if (!target) return false
  // The hero, "My journey" and the end of the page by the same glide as the hero's snap; the rest natively.
  if (id === "top" || id === "journey" || id === "terminus") void glideTo(() => sectionTop(target))
  else target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" })
  const { pathname, search } = window.location
  // Keep history.state: the router keeps its entry key and index in it.
  window.history.replaceState(window.history.state, "", id === "top" ? `${pathname}${search}` : `${pathname}${search}#${id}`)
  // The section's own heading (marked data-section-heading), else its first h1 / h2.
  const heading = target.querySelector<HTMLElement>("[data-section-heading]") ?? target.querySelector<HTMLElement>("h1, h2")
  heading?.focus({ preventScroll: true })
  return true
}
