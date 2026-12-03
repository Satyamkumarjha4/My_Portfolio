import projects from "../../../content/projects.json"
import work from "../../../content/work.json"
import timeline from "../../../content/timeline.json"
import achievements from "../../../content/achievements.json"
import { site } from "../../../config/site"
import type { LineContent } from "../../../content/line"
import type { Achievement, Project, TimelineItem, Work } from "../../../content/schema"
import { placeholderRoutes } from "../../../content/routes"

// The content the line is drawn from, in the order of the files (buildLine keeps that order
// between entries of the same moment). The JSON is validated at build time, so the casts are safe.
export const LINE_CONTENT: LineContent = {
  projects: projects as unknown as Project[],
  work: work as unknown as Work[],
  timeline: timeline as unknown as TimelineItem[],
  achievements: achievements as unknown as Achievement[],
  site,
}

// Every /work and /file page the line links to (placeholders until v3 stage 3).
export const PLACEHOLDERS = placeholderRoutes(LINE_CONTENT)

// "YYYY-MM" of a date in the visitor's time zone: where "Now" sits on the line.
export const monthOf = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
