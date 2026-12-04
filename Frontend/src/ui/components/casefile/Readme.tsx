import type React from "react"
import type { ProjectFile } from "../../../content/files"
import { readmeView, type ReadmeCache } from "../../../content/readme/cache"
import { OutLink } from "./parts"

// The project's README from the build-time cache (src/content/readme: parsed, sanitised and
// highlighted when the site is built; nothing from GitHub reaches the page at runtime).
// `cache` is undefined while it loads and null when there is none.
const Readme: React.FC<{ doc: ProjectFile; cache: ReadmeCache | null | undefined }> = ({ doc, cache }) => {
  const view = doc.readme ? readmeView(cache) : "hidden"
  const loading = doc.readme && cache === undefined
  // The README file on GitHub when it is shown (or too large to show), else the repository.
  const url = view === "hidden" ? doc.repoUrl : (cache?.source?.htmlUrl ?? doc.repoUrl)
  return (
    <div>
      <div className="mb-[18px] flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="m-0 text-[26px] font-extrabold [font-stretch:115%]">From the repository</h3>
        {/* The repository, when there is one: beside the README, or in place of it. */}
        {url && (
          <OutLink href={url} className="font-mono text-[13px]">
            {doc.repoLabel}
          </OutLink>
        )}
      </div>
      {loading ? (
        <p role="status" className="text-file-muted">
          Loading the README…
        </p>
      ) : view === "show" ? (
        // Sanitised at build time (see above): the only dangerouslySetInnerHTML in the app.
        <div className="readme max-w-[78ch]" dangerouslySetInnerHTML={{ __html: cache?.html ?? "" }} />
      ) : view === "too-large" ? (
        <p className="text-base leading-relaxed">This README is too large to show here; it is on GitHub.</p>
      ) : (
        <p className="max-w-[62ch] text-base leading-relaxed text-file-muted">The README isn’t published yet.</p>
      )}
    </div>
  )
}

export default Readme
