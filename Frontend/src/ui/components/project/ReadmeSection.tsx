import type React from "react"
import { ExternalLink } from "lucide-react"
import { readmeView, type ReadmeCache } from "../../../content/readme/cache"

interface Props {
  cache: ReadmeCache
  // Open when the page has little else to read (fewer than two of the written sections).
  open: boolean
}

const fetchedOn = (iso: string | undefined): string | null => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
}

// "From the repository": the project's GitHub README, collapsible. The HTML is made by the
// build (src/content/readme/render.ts: parsed, rewritten, sanitised, highlighted) and read from
// the committed cache; nothing from GitHub reaches the DOM at runtime. Renders nothing when the
// cache says there is nothing worth showing (see readmeView).
export const ReadmeSection: React.FC<Props> = ({ cache, open }) => {
  const view = readmeView(cache)
  if (view === "hidden" || !cache.source) return null
  const { source } = cache
  const repo = `${source.owner}/${source.repo}`
  const file = (source.path ?? "README.md").split("/").pop()
  const url = source.htmlUrl ?? `https://github.com/${repo}`
  const when = fetchedOn(cache.fetchedAt)
  const link = (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-400 hover:text-indigo-300">
      {view === "too-large" ? "Read it on GitHub" : "View on GitHub"}
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
    </a>
  )

  return (
    <section id="readme" aria-labelledby="from-the-repository">
      <h2 id="from-the-repository" className="mb-4 text-2xl font-bold text-white">
        From the repository
      </h2>
      {view === "too-large" ? (
        <p className="text-gray-300">This README is too large to show here. {link}</p>
      ) : (
        <>
          <details open={open} className="group rounded-xl border border-gray-700 bg-gray-800/40">
            <summary className="cursor-pointer select-none rounded-xl px-5 py-4 text-sm text-gray-300 hover:text-white">
              {file} · {repo}
              {when && <> · fetched {when}</>}
            </summary>
            {/* Sanitised at build time (see above): the only dangerouslySetInnerHTML in the app. */}
            <div className="readme border-t border-gray-700 px-5 py-5" dangerouslySetInnerHTML={{ __html: cache.html ?? "" }} />
          </details>
          <p className="mt-3">{link}</p>
        </>
      )}
    </section>
  )
}

export default ReadmeSection
