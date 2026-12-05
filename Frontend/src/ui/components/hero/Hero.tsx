import type React from "react"
import { Link } from "react-router-dom"
import { site } from "../../../config/site"
import { latestCaseFile } from "../../../content/caseFiles"
import { LINE_CONTENT } from "../line/data"
import { projectPath } from "../../../content/meta"
import SectionLink from "../SectionLink"
import PhotoStack from "./PhotoStack"
import { splitName } from "../../utils/names"
import { PAGE } from "../shell/page"

const button = "inline-flex h-12 items-center rounded-full px-5 text-base font-semibold no-underline"

// The first screen of the home page. Everything it says comes from site.ts and the projects
// (the line's copy of them, so the hero adds no content to the main bundle).
const Hero: React.FC = () => {
  const latest = latestCaseFile(LINE_CONTENT.projects)
  const [first, rest] = splitName(site.name)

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
          <SectionLink id="journey" className={`${button} bg-ink text-bg`}>
            Ride the line ↓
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
      {/* Not on short screens, where it would sit on the content. */}
      <SectionLink
        id="journey"
        className="absolute bottom-5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 rounded-sm px-2 py-1 font-mono text-xs text-muted no-underline hover:text-ink sm:bottom-7 [@media(max-height:599.98px)]:hidden"
      >
        Scroll to ride the line
        <span aria-hidden="true" className="relative block h-9 w-0.5 overflow-hidden bg-linear-to-b from-ink to-transparent">
          <span className="hero-cue absolute inset-0 bg-bg" />
        </span>
      </SectionLink>
    </section>
  )
}

export default Hero
