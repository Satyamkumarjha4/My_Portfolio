import { glideTo, sectionY } from "./glide"

// Scrolls to a section of the current page the way a tab click should: the same glide as the
// home page's hero glide (utils/glide.ts, through Lenis where it runs; instant for people who asked
// for less motion), with the section under the sticky top bar ("Contact me", the terminus, is the
// very end of the page). Keeps the URL shareable (#id) without adding a history entry, and moves
// keyboard focus to the section's heading. Returns false when there is no such element, so the caller can fall back to a normal
// navigation.
export const scrollToSection = (id: string): boolean => {
  const target = document.getElementById(id)
  const y = sectionY(id)
  if (!target || y === null) return false
  glideTo(y)
  const { pathname, search } = window.location
  // Keep history.state: the router keeps its entry key and index in it.
  window.history.replaceState(window.history.state, "", id === "top" ? `${pathname}${search}` : `${pathname}${search}#${id}`)
  // The section's own heading (marked data-section-heading), else its first h1 / h2.
  const heading = target.querySelector<HTMLElement>("[data-section-heading]") ?? target.querySelector<HTMLElement>("h1, h2")
  heading?.focus({ preventScroll: true })
  return true
}
