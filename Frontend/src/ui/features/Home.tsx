import type React from "react"
import { usePageMeta } from "../hooks/usePageMeta"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import Hero from "../components/hero/Hero"
import LineSection from "../components/line/LineSection"
import Toolkit from "../components/toolkit/Toolkit"
import Terminus from "../components/terminus/Terminus"

// The home page: the hero, the line, the toolkit and the terminus, in the order of
// config/sections.ts.
const Home: React.FC = () => {
  usePageMeta("/")
  return (
    <>
      <SkipLink />
      <TopBar />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero />
        <LineSection />
        <Toolkit />
      </main>
      <Terminus />
    </>
  )
}

export default Home
