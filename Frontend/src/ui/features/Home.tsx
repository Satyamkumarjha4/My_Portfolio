import type React from "react"
import { useLayoutEffect, useState } from "react"
import { usePageMeta } from "../hooks/usePageMeta"
import { useHeroSnap } from "../hooks/useHeroSnap"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import Hero from "../components/hero/Hero"
import LineSection from "../components/line/LineSection"
import Toolkit from "../components/toolkit/Toolkit"
import Terminus from "../components/terminus/Terminus"

// The footer reveal is on where the terminus fits in the window, from tablets up.
export const REVEAL_MEDIA = "(min-width: 768px)"

// Whether the terminus can sit behind the page: a wide enough window that is taller than the
// terminus. Measured (the terminus's height depends on its content), not a scroll listener.
const useFooterReveal = (): boolean => {
  const [reveal, setReveal] = useState(false)
  useLayoutEffect(() => {
    const footer = document.getElementById("terminus")
    if (!footer || typeof window.matchMedia !== "function") return
    const wide = window.matchMedia(REVEAL_MEDIA)
    const check = () => setReveal(wide.matches && footer.offsetHeight > 0 && footer.offsetHeight <= window.innerHeight)
    check()
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check)
    observer?.observe(footer)
    window.addEventListener("resize", check)
    wide.addEventListener?.("change", check)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", check)
      wide.removeEventListener?.("change", check)
    }
  }, [])
  return reveal
}

// The home page: the hero, the line, the toolkit and the terminus, in the order of
// config/sections.ts.
//
// The footer reveal (index.css): where the terminus fits in the window, it is held at the bottom of
// the window behind the page (position: sticky), and the page above it, on its own background with
// rounded bottom corners and a shadow, slides up off it as you scroll. Elsewhere it simply follows.
// The order in the document, and so the focus order, is the same either way.
const Home: React.FC = () => {
  usePageMeta("/")
  useHeroSnap()
  const reveal = useFooterReveal()
  return (
    <div data-reveal={reveal ? "" : undefined}>
      <div data-page-body="">
        <SkipLink />
        <TopBar />
        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          <Hero />
          <LineSection />
          <Toolkit />
        </main>
      </div>
      <Terminus />
    </div>
  )
}

export default Home
