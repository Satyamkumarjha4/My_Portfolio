import type React from "react"
import { Link, useLocation } from "react-router-dom"
import { PLACEHOLDER_TEXT, placeholderMeta } from "../../content/routes"
import { PLACEHOLDERS } from "../components/line/data"
import type { FromLine } from "../components/line/LineGraph"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import { PAGE } from "../components/shell/page"
import NotFound from "../components/NotFound"
import { usePageMeta } from "../hooks/usePageMeta"

// PLACEHOLDER (v3 stage 2): /work/:company, /work/:company/:file and /file/:slug, the pages the
// line links to besides the projects. Stage 3 replaces this with the case files. A path the
// content does not have is a 404.
const FilePlaceholder: React.FC = () => {
  const { pathname, state } = useLocation()
  const route = PLACEHOLDERS.find((r) => r.path === pathname.replace(/\/+$/, ""))
  usePageMeta(route ? placeholderMeta(route) : null)
  if (!route) return <NotFound />

  // Back to the line with the filters it had, when the visitor came from it.
  const lineSearch = (state as FromLine | null)?.lineSearch ?? ""
  return (
    <>
      <SkipLink />
      <TopBar />
      <main id="main-content" tabIndex={-1} className={`${PAGE} min-h-[60vh] pt-16 pb-24 focus:outline-none`}>
        <p className="font-mono text-[13px] text-muted">Case file</p>
        <h1 className="mt-3 max-w-[22ch] text-[clamp(32px,5vw,56px)] leading-[1.05] font-extrabold tracking-[-0.015em] [font-stretch:118%]">
          {route.title}
        </h1>
        <p className="mt-5 max-w-[56ch] text-lg text-muted">{PLACEHOLDER_TEXT}</p>
        <Link
          to={{ pathname: "/", search: lineSearch, hash: "#line" }}
          className="mt-8 inline-flex h-12 items-center gap-2 rounded-full border-[1.5px] border-ink px-5 text-base font-semibold text-ink no-underline"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-4">
            <path d="M14 8H3M7 4 3 8l4 4" />
          </svg>
          Back to the line
        </Link>
      </main>
    </>
  )
}

export default FilePlaceholder
