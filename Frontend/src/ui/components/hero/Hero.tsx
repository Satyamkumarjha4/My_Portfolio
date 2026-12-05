import type React from "react"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { site } from "../../../config/site"
import { latestCaseFile } from "../../../content/caseFiles"
import { LINE_CONTENT } from "../line/data"
import { projectPath } from "../../../content/meta"
import SectionLink from "../SectionLink"
import PhotoStack from "./PhotoStack"
import { splitName } from "../../utils/names"
import { PAGE } from "../shell/page"
import { scrollToSection } from "../../utils/scrollToSection"

const button = "inline-flex h-12 items-center rounded-full px-5 text-base font-semibold no-underline"

// The first screen of the home page. Everything it says comes from site.ts and the projects
// (the line's copy of them, so the hero adds no content to the main bundle).
const Hero: React.FC = () => {
  const latest = latestCaseFile(LINE_CONTENT.projects)
  const [first, rest] = splitName(site.name)
  // The cue stops pulsing once the visitor scrolls.
  const [still, setStill] = useState(false)
  useEffect(() => {
    const stop = () => setStill(true)
    window.addEventListener("scroll", stop, { once: true, passive: true })
    return () => window.removeEventListener("scroll", stop)
  }, [])

  return (
    // One window tall below the top bar, its content centred, with a cue to scroll at the bottom.
    <section
      id="top"
      aria-labelledby="hero-name"
      className={`${PAGE} relative flex min-h-[calc(100svh-var(--topbar-h))] flex-wrap content-center items-center gap-12 pt-10 pb-24 sm:pb-[110px]`}
    >
      <div className="min-w-0 flex-[999_1_560px]">
        <p className="mb-[18px] flex items-center gap-2.5 font-mono text-[13px] text-muted">
          <span aria-hidden="true" className="inline-block size-3.5 shrink-0 rounded-full border-4 border-work bg-bg" />
          {site.statusLine}
        </p>
        <h1
          id="hero-name"
          tabIndex={-1}
          className="text-[clamp(44px,7.2vw,92px)] leading-[0.95] font-extrabold tracking-[-0.02em] [font-stretch:125%] focus:outline-none"
        >
          {first} <br />
          {rest}
        </h1>
        <p className="mt-6 max-w-[30ch] text-[clamp(20px,2.2vw,26px)] leading-[1.3] font-medium">{site.roleLine}</p>
        <p className="mt-3.5 max-w-[56ch] text-base leading-[1.6] text-muted">{site.bio}</p>
        <div className="mt-7 flex flex-wrap gap-2.5">
          <SectionLink id="journey" className={`${button} gap-2 bg-ink text-bg`}>
            Ride my journey <span aria-hidden="true">↓</span>
          </SectionLink>
          {latest && (
            <Link to={projectPath(latest.slug)} className={`${button} border-[1.5px] border-ink text-ink`}>
              Open the latest case file
              <span className="sr-only">: {latest.title}</span>
            </Link>
          )}
        </div>
      </div>
      <PhotoStack photos={site.photos} />
      {/* The cue: a button that glides to "My journey". It pulses (a ring, and the arrow dipping)
          until the visitor first scrolls, three times at most, and never for people who ask for
          less motion (index.css, "The hero's cue"). Not on short screens, where it would sit on
          the content. */}
      <div className="absolute inset-x-0 bottom-5 flex justify-center sm:bottom-7 [@media(max-height:599.98px)]:hidden">
        <button
          type="button"
          data-cue={still ? "still" : "pulse"}
          onClick={() => scrollToSection("journey")}
          className="hero-cue relative inline-flex h-11 items-center gap-2 rounded-full border border-rule bg-card px-[18px] text-sm font-semibold text-ink hover:border-ink"
        >
          Ride my journey
          <span aria-hidden="true" className="hero-cue-arrow inline-block">
            ↓
          </span>
        </button>
      </div>
    </section>
  )
}

export default Hero
