import { useCallback, useMemo } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { sameSkill } from "../../../content/line"
import { KEEP_SCROLL } from "../line/query"

// The toolkit's state, kept in the URL so a skill can be shared and Back/Forward work:
//   ?tk=Python        the skill picked (the split view); none = the grid
//   &tkview=all       "Everything" (none = "Highlights")
// Independent of the journey's own ?skill= filter.
export interface ToolkitQuery {
  skill: string | null // as the toolkit names it
  everything: boolean
}

// A skill of the URL, in the toolkit's own spelling; unknown names are ignored.
export const parseToolkitQuery = (search: string, skills: readonly string[]): ToolkitQuery => {
  const params = new URLSearchParams(search)
  const asked = params.get("tk")?.trim()
  const skill = asked ? (skills.find((s) => sameSkill(s, asked)) ?? null) : null
  return { skill, everything: skill !== null && params.get("tkview") === "all" }
}

// The search string for `query`, keeping every other parameter of `search` as it was.
export const toolkitSearch = (search: string, query: ToolkitQuery): string => {
  const params = new URLSearchParams(search)
  params.delete("tk")
  params.delete("tkview")
  const parts = [params.toString()].filter(Boolean)
  if (query.skill) parts.push(`tk=${encodeURIComponent(query.skill)}`)
  if (query.skill && query.everything) parts.push("tkview=all")
  return parts.length ? `?${parts.join("&")}` : ""
}

// The query of the current URL and a way to change it: each change is a history entry that keeps
// the page where it is and ends in #toolkit, so a shared link opens on the toolkit.
export function useToolkitQuery(skills: readonly string[]): [ToolkitQuery, (next: ToolkitQuery) => void] {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const query = useMemo(() => parseToolkitQuery(search, skills), [search, skills])
  const update = useCallback(
    (next: ToolkitQuery) => navigate({ pathname, search: toolkitSearch(search, next), hash: "#toolkit" }, { state: KEEP_SCROLL }),
    [navigate, pathname, search],
  )
  return [query, update]
}

export const stopsWord = (n: number): string => (n === 1 ? "stop" : "stops")
// The split view's heading, and what the live region says: "15 stops where I used Python".
export const resultsTitle = (n: number, skill: string): string => `${n} ${stopsWord(n)} where I used ${skill}`
