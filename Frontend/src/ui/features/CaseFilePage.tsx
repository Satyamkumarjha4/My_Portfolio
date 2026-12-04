import type React from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { findFile, nextFile, sheetOf, type SheetId } from "../../content/files"
import CaseFile from "../components/casefile/CaseFile"
import { lineReturn, type FromLine } from "../components/casefile/back"
import { FILES } from "../components/casefile/data"
import NotFound from "../components/NotFound"
import SkipLink from "../components/shell/SkipLink"
import TopBar from "../components/shell/TopBar"
import { PAGE } from "../components/shell/page"
import { usePageMeta } from "../hooks/usePageMeta"
import { useReadme } from "../hooks/useReadme"

const back = "inline-flex h-11 items-center gap-2 rounded-full border-[1.5px] border-ink px-4 font-semibold no-underline"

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

  const sheet = sheetOf(doc, new URLSearchParams(search).get("sheet"))
  const from = (state as FromLine | null) ?? {}
  // Passed to every link inside the case files, so the way back to the line survives them.
  const keep: FromLine = from.lineSearch === undefined ? {} : { lineSearch: from.lineSearch }

  // A tab replaces the history entry (Back leaves the file) and keeps the page where it is.
  const onSheet = (next: SheetId) =>
    navigate({ pathname, search: next === "cover" ? "" : `?sheet=${next}` }, { replace: true, state: { ...keep, keepScroll: true } })

  const after = nextFile(FILES, doc)

  return (
    <>
      <SkipLink />
      <TopBar />
      <main id="main-content" tabIndex={-1} className={`${PAGE} pt-6 pb-16 focus:outline-none`}>
        <nav aria-label="Back" className="mb-6 flex flex-wrap gap-2.5">
          <Link to={lineReturn(doc, from.lineSearch)} className={`${back} text-ink`}>
            ← Back to the line
          </Link>
          {doc.kind === "restricted" && (
            <Link to={{ pathname: doc.company.path, search: "?sheet=files" }} state={keep} className={`${back} bg-ink text-bg`}>
              ← {doc.company.title} file
            </Link>
          )}
        </nav>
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
    </>
  )
}

export default CaseFilePage
