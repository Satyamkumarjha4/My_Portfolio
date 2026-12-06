import { useEffect, type RefObject } from "react"
import { domeClip, GLOW_PAD, glowPath, revealFrame, revealProgress, springMoving, springStep, type Spring } from "../utils/reveal"

// Under this much distance below the window, main's bottom edge cannot show: the dome stays at its
// resting depth there, so scrolling the rest of the page never touches the clip.
const OFF_SCREEN = 200

// The footer reveal on the home page (utils/reveal.ts has the maths): a dome cut out of <main>'s
// bottom with clip-path, the glowing line along it (components/terminus/Horizon.tsx), and the
// footer's photo card settling as it is uncovered. A frame is asked for on scroll, resize and when
// main or the footer changes size, and frames keep coming only while the spring moves. Styles are
// written straight to the elements, and only when they change; no React state.
export function useTerminusReveal(mainRef: RefObject<HTMLElement | null>, horizonRef: RefObject<SVGSVGElement | null>): void {
  useEffect(() => {
    const main = mainRef.current
    const hz = horizonRef.current
    const term = document.getElementById("terminus")
    if (!main || !hz || !term) return
    const card = term.querySelector<HTMLElement>("[data-terminus-card]")
    const dim = term.querySelector<HTMLElement>("[data-terminus-dim]")
    const paths = [...hz.querySelectorAll("path")]
    const gradient = hz.querySelector("linearGradient")
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)")

    // The last value written to each place, so an unchanged one is not written again.
    const written = new Map<string, string>()
    const write = (key: string, value: string, apply: (v: string) => void) => {
      if (written.get(key) === value) return
      written.set(key, value)
      apply(value)
    }

    let spring: Spring = { kick: 0, kv: 0 }
    let lastY = window.scrollY
    let lastT = performance.now()
    let raf = 0

    const frame = () => {
      raf = 0
      const now = performance.now()
      const v = (window.scrollY - lastY) / Math.max(16, now - lastT)
      lastY = window.scrollY
      lastT = now
      const reduced = reducedQuery.matches
      spring = reduced ? { kick: 0, kv: 0 } : springStep(spring, v)

      const r = main.getBoundingClientRect()
      const W = main.offsetWidth
      const H = main.offsetHeight
      const vh = window.innerHeight
      const near = r.bottom < vh + OFF_SCREEN
      const p = revealProgress(vh - r.bottom, term.offsetHeight, vh)
      const f = near ? revealFrame(p, spring.kick, window.innerWidth, reduced) : revealFrame(0, 0, window.innerWidth, reduced)
      const d = Math.round(f.d * 10) / 10

      write("clip", domeClip(W, H, d), (v) => (main.style.clipPath = v))

      const onScreen = r.bottom < vh + GLOW_PAD && r.bottom > 0
      write("glow", onScreen ? f.glowOpacity.toFixed(3) : "0", (v) => (hz.style.opacity = v))
      if (onScreen) {
        write("w", String(W), (v) => {
          hz.setAttribute("width", v)
          gradient?.setAttribute("x2", v)
        })
        write("h", String(Math.ceil(d + GLOW_PAD * 2)), (v) => hz.setAttribute("height", v))
        write("at", `translate(${r.left.toFixed(1)}px, ${(r.bottom - d - GLOW_PAD).toFixed(1)}px)`, (v) => (hz.style.transform = v))
        write("path", glowPath(W, d), (v) => paths.forEach((path) => path.setAttribute("d", v)))
      }

      if (card) write("card", reduced ? "" : `translateY(${f.translate.toFixed(2)}px) scale(${f.scale.toFixed(4)})`, (v) => (card.style.transform = v))
      if (dim) write("dim", f.shade.toFixed(3), (v) => (dim.style.opacity = v))

      if (!reduced && springMoving(spring)) raf = requestAnimationFrame(frame)
    }
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }

    ask()
    window.addEventListener("scroll", ask, { passive: true })
    window.addEventListener("resize", ask)
    reducedQuery.addEventListener?.("change", ask)
    // The toolkit's split view, the journey's Everything, fonts: main's height changes, and the clip
    // is in px.
    const sized = typeof ResizeObserver === "function" ? new ResizeObserver(ask) : null
    sized?.observe(main)
    sized?.observe(term)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", ask)
      window.removeEventListener("resize", ask)
      reducedQuery.removeEventListener?.("change", ask)
      sized?.disconnect()
      main.style.clipPath = ""
      if (card) card.style.transform = ""
      if (dim) dim.style.opacity = ""
    }
  }, [mainRef, horizonRef])
}
