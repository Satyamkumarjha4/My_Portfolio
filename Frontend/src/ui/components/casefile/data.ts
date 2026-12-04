import projects from "../../../content/projects.json"
import work from "../../../content/work.json"
import timeline from "../../../content/timeline.json"
import achievements from "../../../content/achievements.json"
import { site } from "../../../config/site"
import { buildFiles } from "../../../content/files"
import type { Achievement, Project, TimelineItem, Work } from "../../../content/schema"

// Every case file, built once from the full content. Only the case-file route imports this module,
// so the full records travel with that route's chunk, not with the home page. The JSON is
// validated at build time, so the casts are safe.
export const FILES = buildFiles({
  projects: projects as unknown as Project[],
  work: work as unknown as Work[],
  timeline: timeline as unknown as TimelineItem[],
  achievements: achievements as unknown as Achievement[],
  site,
})
