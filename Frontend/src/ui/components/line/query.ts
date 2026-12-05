import { useCallback, useMemo } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { LINE_CATEGORIES, type LineCategory } from "../../../content/line"

// What the line shows, kept in the URL so a filtered line can be shared and Back/Forward work:
//   ?show=projects,hackathons   categories (none = all)
//   &skill=LangGraph            a skill, from the toolkit
//   &view=all                   "Everything" (none = "Highlights")
export interface LineQuery {
  show: LineCategory[] // in LINE_CATEGORIES order; empty = every category
  skill: string | null
  everything: boolean
}

// The words used in the URL, and on the chips.
export const CATEGORY_PARAM: Record<LineCategory, string> = {
  career: "career",
  edu: "education",
  proj: "projects",
  hack: "hackathons",
  cert: "certifications",
}

// The chips' labels.
export const CATEGORY_LABEL: Record<LineCategory, string> = {
  career: "Career",
  edu: "Education",
  proj: "Projects",
  hack: "Hackathons",
  cert: "Certifications",
}

const SKILL_MAX = 60
const byParam = new Map(LINE_CATEGORIES.map((c) => [CATEGORY_PARAM[c], c]))

// Unknown words are ignored; every category at once is the same as none.
export const parseLineQuery = (search: string): LineQuery => {
  const params = new URLSearchParams(search)
  const words = new Set((params.get("show") ?? "").split(",").map((w) => w.trim().toLowerCase()))
  const picked = new Set([...words].flatMap((w) => byParam.get(w) ?? []))
  const show = picked.size === LINE_CATEGORIES.length ? [] : LINE_CATEGORIES.filter((c) => picked.has(c))
  const skill = params.get("skill")?.trim().slice(0, SKILL_MAX) || null
  return { show, skill, everything: params.get("view") === "all" }
}

// The search string for `query`, keeping any other parameters of `search` as they were.
// Commas stay readable (show=projects,hackathons).
export const lineSearch = (search: string, query: LineQuery): string => {
  const params = new URLSearchParams(search)
  for (const key of ["show", "skill", "view"]) params.delete(key)
  const parts = [params.toString()].filter(Boolean)
  if (query.show.length) parts.push(`show=${query.show.map((c) => CATEGORY_PARAM[c]).join(",")}`)
  if (query.skill) parts.push(`skill=${encodeURIComponent(query.skill)}`)
  if (query.everything) parts.push("view=all")
  return parts.length ? `?${parts.join("&")}` : ""
}

// Turns a category on or off. Picking every category is the same as "All".
export const toggleCategory = (show: readonly LineCategory[], category: LineCategory): LineCategory[] => {
  const next = show.includes(category) ? show.filter((c) => c !== category) : [...show, category]
  return next.length === LINE_CATEGORIES.length ? [] : LINE_CATEGORIES.filter((c) => next.includes(c))
}

const listOf = (show: readonly LineCategory[]) => show.map((c) => CATEGORY_LABEL[c].toLowerCase()).join(" + ")

// The sentence under the chips: what the line is showing.
export const filterNote = ({ show, skill, everything }: LineQuery): string => {
  const stays = "The main line and “Now” always stay."
  if (skill && show.length) return `Showing everything in ${listOf(show)} where I used ${skill}. ${stays}`
  if (skill) return `Showing every stop where I used ${skill}.`
  if (show.length) return `Showing everything in ${listOf(show)}. ${stays}`
  return everything ? "Showing everything." : "Showing highlights. Pick a filter or “Everything” to see more."
}

// Where "My journey" is one window tall, with the timeline scrolling inside it (LineSection). The
// same query is the `pin` variant in index.css.
export const PINNED = "(min-width: 768px) and (min-height: 640px)"

// Router state that tells ScrollToTop (App.tsx) to leave the scroll position alone.
export const KEEP_SCROLL = { keepScroll: true }

// The query of the current URL, and a way to change it. Each change is a new history entry
// (so Back undoes it) that keeps the page where it is, and ends in #journey so a shared link opens
// on the line.
export function useLineQuery(): [LineQuery, (change: Partial<LineQuery>) => void] {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const query = useMemo(() => parseLineQuery(search), [search])
  const update = useCallback(
    (change: Partial<LineQuery>) =>
      navigate({ pathname, search: lineSearch(search, { ...query, ...change }), hash: "#journey" }, { state: KEEP_SCROLL }),
    [navigate, pathname, search, query],
  )
  return [query, update]
}
