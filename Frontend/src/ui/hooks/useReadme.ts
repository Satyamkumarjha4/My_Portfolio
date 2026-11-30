import { useEffect, useState } from "react"
import type { ReadmeCache } from "../../content/readme/cache"

// One lazy module per cached README: Vite turns each file into its own small chunk, loaded only
// by the project page that needs it (and not at all for a project that has none).
const modules = import.meta.glob<ReadmeCache>("../../generated/readmes/*.json", { import: "default" })

export const loadReadme = async (slug: string): Promise<ReadmeCache | null> => {
  const load = modules[`../../generated/readmes/${slug}.json`]
  if (!load) return null
  try {
    return await load()
  } catch {
    return null
  }
}

// undefined while it loads, null when there is no cache file.
export function useReadme(slug: string | undefined): ReadmeCache | null | undefined {
  const [state, setState] = useState<{ slug: string | undefined; cache: ReadmeCache | null } | null>(null)
  useEffect(() => {
    let cancelled = false
    if (!slug) return
    loadReadme(slug).then((cache) => {
      if (!cancelled) setState({ slug, cache })
    })
    return () => {
      cancelled = true
    }
  }, [slug])
  if (!slug) return null
  return state?.slug === slug ? state.cache : undefined
}
