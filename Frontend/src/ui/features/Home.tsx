import type React from "react"
import { site } from "../../config/site"
import { usePageMeta } from "../hooks/usePageMeta"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import Hero from "../components/hero/Hero"
import LineSection from "../components/line/LineSection"
import { PAGE } from "../components/shell/page"

// PLACEHOLDER (v3 stage 1): marks a section a later stage fills in. Remove with the last one.
const Pending: React.FC<{ what: string }> = ({ what }) => (
  <p className="mt-6 rounded-[4px] border border-dashed border-rule px-4 py-6 font-mono text-[13px] text-muted">
    Placeholder: {what} is built in a later stage.
  </p>
)

const headingClass = "font-extrabold tracking-[-0.015em] [font-stretch:118%] focus:outline-none"

// The home page: the hero, the line, the toolkit and the terminus, in the order of
// config/sections.ts. Each section keeps its final id and heading.
const Home: React.FC = () => {
  usePageMeta("/")
  return (
    <>
      <SkipLink />
      <TopBar />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Hero />

        <LineSection />

        <section id="toolkit" aria-labelledby="toolkit-heading" className={`${PAGE} pt-6 pb-16`}>
          <h2 id="toolkit-heading" tabIndex={-1} data-section-heading className={`border-t-2 border-ink pt-[18px] text-[44px] leading-none ${headingClass}`}>
            My toolkit
          </h2>
          <Pending what="the toolkit" />
        </section>
      </main>

      <footer id="terminus" aria-labelledby="terminus-heading" className="border-t border-rule">
        <div className={`${PAGE} pt-14 pb-[72px]`}>
          <p className="flex items-center gap-3 font-mono text-[13px] text-muted">
            <span aria-hidden="true" className="inline-block size-[30px] rounded-full border-[6px] border-work" />
            Terminus
          </p>
          <h2 id="terminus-heading" tabIndex={-1} data-section-heading className={`mt-4 text-[40px] leading-[1.05] ${headingClass}`}>
            {site.terminus.title}
          </h2>
          <Pending what="the terminus (contact details and links)" />
        </div>
      </footer>
    </>
  )
}

export default Home
