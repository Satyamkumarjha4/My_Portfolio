import type React from "react"
import { useRef } from "react"
import { usePageMeta } from "../hooks/usePageMeta"
import { useSectionSnap } from "../hooks/useSectionSnap"
import { useTerminusReveal } from "../hooks/useTerminusReveal"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import Hero from "../components/hero/Hero"
import LineSection from "../components/line/LineSection"
import Toolkit from "../components/toolkit/Toolkit"
import Terminus from "../components/terminus/Terminus"
import Horizon from "../components/terminus/Horizon"
import BackToTop from "../components/shell/BackToTop"

// The home page: the hero, the line, the toolkit and the terminus, in the order of
// config/sections.ts. The top bar sticks to the top of the window, and the hero and the journey
// glide to one another (hooks/useSectionSnap.ts); from there down the page scrolls freely. The page's bottom edge rises off the
// terminus like a horizon (hooks/useTerminusReveal.ts). Past the hero, a floating button glides
// back to the top (components/shell/BackToTop.tsx).
const Home: React.FC = () => {
  usePageMeta("/")
  useSectionSnap()
  const main = useRef<HTMLElement>(null)
  const horizon = useRef<SVGSVGElement>(null)
  useTerminusReveal(main, horizon)

  // data-reveal: the terminus waits behind the page, which scrolls up off it (index.css, "The terminus").
  return (
    <div data-reveal="">
      <SkipLink />
      <TopBar sticky />
      <main ref={main} id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero />
        <LineSection />
        <Toolkit />
      </main>
      <Terminus />
      <Horizon ref={horizon} />
      <BackToTop />
    </div>
  )
}

export default Home
