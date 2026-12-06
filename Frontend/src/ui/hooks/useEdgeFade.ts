import { useCallback, useRef } from "react"

// A row that scrolls sideways (the chips on a phone) fades out at the side that has more, so it
// reads as one that scrolls: data-more="start" | "end" | "both" on the row, for index.css
// (".chip-row"). Nothing when it all fits. Kept up to date on scroll and when the row or its
// chips change size. A chip that takes keyboard focus is brought fully into view, clear of the
// fade (the browser leaves one that shows a sliver). Returns a ref callback.

// The width of the fade (index.css, .chip-row --fade).
const FADE = 40
export function useEdgeFade<T extends HTMLElement>(): (el: T | null) => void {
  const cleanup = useRef<(() => void) | null>(null)
  return useCallback((el: T | null) => {
    cleanup.current?.()
    cleanup.current = null
    if (!el) return
    let raf = 0
    const update = () => {
      raf = 0
      const max = el.scrollWidth - el.clientWidth
      const start = el.scrollLeft > 2
      const end = max > 2 && el.scrollLeft < max - 2
      const more = start && end ? "both" : start ? "start" : end ? "end" : null
      if (more) el.setAttribute("data-more", more)
      else el.removeAttribute("data-more")
    }
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    const onFocus = (e: FocusEvent) => {
      const chip = e.target instanceof HTMLElement && e.target !== el ? e.target : null
      if (!chip) return
      const a = chip.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      const by = a.left < b.left + FADE ? a.left - (b.left + FADE) : a.right > b.right - FADE ? a.right - (b.right - FADE) : 0
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      if (by) el.scrollBy({ left: by, behavior: reduced ? "instant" : "smooth" })
    }
    update()
    el.addEventListener("scroll", ask, { passive: true })
    el.addEventListener("focusin", onFocus)
    const sized = typeof ResizeObserver === "function" ? new ResizeObserver(ask) : null
    sized?.observe(el)
    for (const child of el.children) sized?.observe(child)
    cleanup.current = () => {
      cancelAnimationFrame(raf)
      el.removeEventListener("scroll", ask)
      el.removeEventListener("focusin", onFocus)
      sized?.disconnect()
    }
  }, [])
}
