import type React from "react"
import { useEffect, useRef } from "react"
import { scrollToSection } from "../../utils/scrollToSection"
import { liftToClear, type Box } from "../../utils/clearance"

const LABEL = "Back to the top"
// Room left between the button and anything it must not cover.
const GAP = 8

// What the button must not cover in the footer, where it can rest over the page for good: links,
// buttons, the contact tiles, and each line of text (the lines' own boxes, not their blocks), only
// where the footer is uncovered (below <main>'s bottom edge). Elsewhere the page scrolls under it.
const footerObstacles = (term: HTMLElement, uncoveredFrom: number, height: number): Box[] => {
  const boxes: Box[] = []
  const add = (r: DOMRect) => {
    const top = Math.max(r.top, uncoveredFrom)
    if (r.width < 2 || r.bottom <= top || top >= height) return
    boxes.push({ left: r.left, top, right: r.right, bottom: r.bottom })
  }
  for (const el of term.querySelectorAll<HTMLElement>('a[href], button, .term-tile')) add(el.getBoundingClientRect())
  const walker = document.createTreeWalker(term, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || node.parentElement?.closest('.sr-only, [role="status"]')) continue
    range.selectNodeContents(node)
    for (const r of range.getClientRects()) add(r)
  }
  return boxes
}

// The round button in the bottom-right corner of the home page that glides back to the top. Hidden
// on the hero; it fades in (and slides up) once the page is past it. It rises just enough not to
// cover anything in the footer. Hidden while the phone menu, a case file or a dialog is open, and
// in print (index.css, "Back to the top"). Its state is written straight to the element, once a
// frame at most, as the footer reveal does (hooks/useTerminusReveal.ts).
const BackToTop: React.FC = () => {
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const el = button.current
    if (!el) return
    let raf = 0
    let shown = false
    let lift = -1

    const frame = () => {
      raf = 0
      const hero = document.getElementById("top")
      // Past the hero: from the place the journey snaps to (the hero's height), less a few px.
      const past = window.scrollY >= (hero ? hero.offsetHeight : window.innerHeight) - 8
      if (past !== shown) {
        shown = past
        el.toggleAttribute("data-shown", past)
      }

      let next = 0
      const term = document.getElementById("terminus")
      const main = document.getElementById("main-content")
      const height = document.documentElement.clientHeight
      if (term && term.getBoundingClientRect().top < height) {
        // Where the button rests, from its own corner offsets (env() for the phone's safe areas).
        const cs = getComputedStyle(el)
        const right = document.documentElement.clientWidth - parseFloat(cs.right)
        const bottom = height - parseFloat(cs.bottom)
        const rest = { left: right - el.offsetWidth, top: bottom - el.offsetHeight, right, bottom }
        const uncovered = main ? main.getBoundingClientRect().bottom : 0
        const topbar = document.querySelector("[data-topbar]")?.getBoundingClientRect().bottom ?? 0
        next = Math.round(liftToClear(rest, footerObstacles(term, uncovered, height), GAP, Math.max(0, rest.top - topbar - GAP)))
      }
      if (next !== lift) {
        lift = next
        el.style.setProperty("--lift", `${next}px`)
      }
    }
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }

    ask()
    window.addEventListener("scroll", ask, { passive: true })
    window.addEventListener("resize", ask)
    // The footer's panel changes size (fonts, Copy's label), and main's height with the toolkit.
    const sized = typeof ResizeObserver === "function" ? new ResizeObserver(ask) : null
    for (const id of ["terminus", "main-content"]) {
      const target = document.getElementById(id)
      if (target) sized?.observe(target)
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", ask)
      window.removeEventListener("resize", ask)
      sized?.disconnect()
    }
  }, [])

  // The site's glide to the hero (utils/glide.ts: Lenis's scrollTo where it runs; instant with less
  // motion), and focus on the hero's heading, so a keyboard is not left at the bottom of the page.
  const toTop = () => {
    if (!scrollToSection("top")) window.scrollTo({ top: 0, behavior: "instant" })
  }

  return (
    <button ref={button} type="button" aria-label={LABEL} title={LABEL} onClick={toTop} className="to-top">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
      </svg>
    </button>
  )
}

export default BackToTop
