import type React from "react"
import { useEffect } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { findFile, nextFile, sheetOf, type FileDoc, type SheetId } from "../../content/files"
import CaseFile from "../components/casefile/CaseFile"
import { lineReturn, type FromLine } from "../components/casefile/back"
import { FILES } from "../components/casefile/data"
import NotFound from "../components/NotFound"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import { PAGE } from "../components/shell/page"
import { usePageMeta } from "../hooks/usePageMeta"
import { useReadme } from "../hooks/useReadme"

const back =
  "inline-flex h-10 min-w-0 shrink items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3 text-sm font-semibold whitespace-nowrap no-underline sm:h-11 sm:px-4 sm:text-[15px]"

// While a case file is open the page itself does not scroll (index.css: html.casefile-open, for
// windows at least 520px tall); leaving it gives the scroll back.
const useScrollLock = () =>
  useEffect(() => {
    const html = document.documentElement
    html.classList.add("casefile-open")
    return () => html.classList.remove("casefile-open")
  }, [])

// Every page of a line entry: /projects/:slug, /work/:company, /work/:company/:file and
// /file/:slug. The file comes from src/content/files.ts; the open sheet is in the URL (?sheet=stack)
// so it can be shared. A path the content does not have is a 404.
const CaseFilePage: React.FC = () => {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const doc = findFile(FILES, pathname)
  usePageMeta(doc ? doc.meta : null)
  const readme = useReadme(doc?.kind === "major" && doc.readme ? doc.slug : undefined)
  if (!doc) return <NotFound />
  return <Open doc={doc} pathname={pathname} search={search} state={state} navigate={navigate} readme={readme} />
}

// A case file that exists (hooks that only make sense then live here).
const Open: React.FC<{
  doc: FileDoc
  pathname: string
  search: string
  state: unknown
  navigate: ReturnType<typeof useNavigate>
  readme: ReturnType<typeof useReadme>
}> = ({ doc, pathname, search, state, navigate, readme }) => {
  useScrollLock()

  const sheet = sheetOf(doc, new URLSearchParams(search).get("sheet"))
  const from = (state as FromLine | null) ?? {}
  // Passed to every link inside the case files, so the way back to the line survives them.
  const keep: FromLine = from.lineSearch === undefined ? {} : { lineSearch: from.lineSearch }

  // A tab replaces the history entry (Back leaves the file) and keeps the page where it is.
  const onSheet = (next: SheetId) =>
    navigate({ pathname, search: next === "cover" ? "" : `?sheet=${next}` }, { replace: true, state: { ...keep, keepScroll: true } })

  const after = nextFile(FILES, doc)

  // In the top bar, after the logo (on phones, two of them get their own row there). Phones get the
  // short label; the accessible names stay whole.
  const backLinks = (
    <nav aria-label="Back" className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
      <Link to={lineReturn(doc, from.lineSearch)} aria-label="Back to my journey" className={`${back} shrink-0 text-ink`}>
        <span aria-hidden="true">←</span>
        <span className="sm:hidden">My journey</span>
        <span className="max-sm:hidden">Back to my journey</span>
      </Link>
      {doc.kind === "restricted" && (
        <Link
          to={{ pathname: doc.company.path, search: "?sheet=files" }}
          state={keep}
          aria-label={`Back to the ${doc.company.title} file`}
          className={`${back} bg-ink text-bg`}
        >
          <span aria-hidden="true">←</span>
          <span className="min-w-0 truncate">{doc.company.title} file</span>
        </Link>
      )}
    </nav>
  )

  return (
    // On windows at least 520px tall the page is exactly the window: the top bar, then the case file
    // filling the rest (its content scrolls inside it). Shorter windows scroll as a page.
    <div className="flex flex-col tall:h-dvh">
      <SkipLink />
      <TopBar back={backLinks} backRow={doc.kind === "restricted"} />
      <main id="main-content" tabIndex={-1} className={`${PAGE} flex min-h-0 flex-1 flex-col pt-3 pb-3 focus:outline-none sm:pt-5 sm:pb-6`}>
        <CaseFile
          key={doc.path}
          doc={doc}
          sheet={sheet}
          onSheet={onSheet}
          readme={readme}
          linkState={keep}
          nextFile={
            after && (
              <Link to={after.path} state={keep} className="inline-flex h-11 items-center rounded-full bg-file-ink px-4 font-semibold text-file-paper no-underline">
                Next file →<span className="sr-only">: {after.title}</span>
              </Link>
            )
          }
        />
      </main>
    </div>
  )
}

export default CaseFilePage
