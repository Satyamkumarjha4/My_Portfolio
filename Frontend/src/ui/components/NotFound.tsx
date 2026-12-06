import type React from "react"
import { Link } from "react-router-dom"
import { notFoundMeta } from "../../content/meta"
import { usePageMeta } from "../hooks/usePageMeta"
import SkipLink from "./shell/SkipLink"
import TopBar from "./shell/TopBar"
import { PAGE } from "./shell/page"

// Shown for every path the app has no page for, including an unknown /projects/<slug>. The server
// answers those with a 404 status (dist/404.html is this same app, see scripts/route-pages.mjs).
const NotFound: React.FC = () => {
  usePageMeta(notFoundMeta)
  return (
    <>
      <SkipLink />
      <TopBar />
      <main id="main-content" tabIndex={-1} className={`${PAGE} flex min-h-[calc(100svh-var(--topbar-h))] flex-col justify-center py-16 focus:outline-none`}>
        <p className="flex items-center gap-3 font-mono text-[13px] text-muted">
          {/* A piece of the main line that stops short: dashed, with an empty ring at its end. */}
          <span aria-hidden="true" className="inline-block w-12 border-t-4 border-dashed border-main" />
          <span aria-hidden="true" className="inline-block size-4 rounded-full border-[3px] border-dashed border-main" />
          404 · no stop here
        </p>
        <h1 className="mt-5 text-[clamp(48px,9vw,112px)] leading-[0.95] font-extrabold tracking-[-0.02em] [font-stretch:125%]">Off the line.</h1>
        <p className="mt-5 max-w-[46ch] text-lg leading-normal text-muted">There is no page at this address. Every file I have is a stop on the line.</p>
        <p className="mt-8">
          <Link to="/#journey" className="inline-flex h-12 items-center rounded-full bg-ink px-5 text-base font-semibold text-bg no-underline">
            Back to my journey
          </Link>
        </p>
      </main>
    </>
  )
}

export default NotFound
