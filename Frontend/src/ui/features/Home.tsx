import type React from "react"
import { site } from "../../config/site"
import { usePageMeta } from "../hooks/usePageMeta"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import Hero from "../components/hero/Hero"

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

        <section id="line" aria-labelledby="line-heading" className="mx-auto max-w-[1000px] px-4 pt-10 pb-14 sm:px-6">
          <h2 id="line-heading" tabIndex={-1} data-section-heading className={`text-[44px] leading-none ${headingClass}`}>
            The line
          </h2>
          <Pending what="the line (education, work, projects and milestones, with their case files)" />
        </section>

        <section id="toolkit" aria-labelledby="toolkit-heading" className="mx-auto max-w-[1000px] border-t-2 border-ink px-4 pt-6 pb-16 sm:px-6">
          <h2 id="toolkit-heading" tabIndex={-1} data-section-heading className={`text-[44px] leading-none ${headingClass}`}>
            Toolkit
          </h2>
          <Pending what="the toolkit" />
        </section>
      </main>

      <footer id="terminus" aria-labelledby="terminus-heading" className="border-t border-rule">
        <div className="mx-auto max-w-[1200px] px-4 pt-14 pb-[72px] sm:px-6">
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
