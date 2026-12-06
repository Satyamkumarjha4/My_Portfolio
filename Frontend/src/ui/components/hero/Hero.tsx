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

const button = "inline-flex h-12 items-center gap-2 rounded-full px-5 text-base font-semibold no-underline"

// The first screen of the home page. Everything it says comes from site.ts and the projects
// (the line's copy of them, so the hero adds no content to the main bundle).
const Hero: React.FC = () => {
  const latest = latestCaseFile(LINE_CONTENT.projects)
  const [first, rest] = splitName(site.name)
  // The cue pulses (three times, CSS) until the page first scrolls, then stays still for good.
  const [still, setStill] = useState(false)
  useEffect(() => {
    if (still) return
    const onScroll = () => {
      if (window.scrollY > 8) setStill(true)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [still])

  return (
    // One window tall below the top bar, its content centred, with a cue to scroll at the bottom.
    // Clipped sideways: under 341px wide the deepest photo frame's tilted corner reaches past the
    // window and would scroll the page sideways (it is off the screen either way).
    <section
      id="top"
      aria-labelledby="hero-name"
      className={`${PAGE} relative flex overflow-x-clip min-h-[calc(100svh-var(--topbar-h))] flex-wrap content-center items-center gap-12 pt-10 pb-24 sm:pb-[110px]`}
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
          <SectionLink id="journey" className={`${button} bg-ink text-bg`}>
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
      {/* The cue: the same link as the main button, at the bottom of the screen. Not on short
          screens, where it would sit on the content. The pulse is index.css ("The hero's cue"). */}
      <SectionLink
        id="journey"
        data-cue={still ? "still" : "pulse"}
        className="hero-cue absolute bottom-7 left-1/2 inline-flex h-[46px] -translate-x-1/2 items-center gap-2.5 rounded-full border-[1.5px] border-ink bg-bg px-5 text-[15px] font-bold whitespace-nowrap text-ink no-underline [@media(max-height:599.98px)]:hidden"
      >
        Ride my journey <span aria-hidden="true" className="hero-cue-arrow inline-block">↓</span>
      </SectionLink>
    </section>
  )
}

export default Hero
