import projectsJson from "../../content/projects.json"
import techStacksJson from "../../content/techStacks.json"
import timelineJson from "../../content/timeline.json"
import achievementsJson from "../../content/achievements.json"
import { sortAchievements, sortProjects, sortTechStacks, sortTimeline } from "../../content/sort"
import type { ContentMap, ContentName } from "../../content/schema"

// work.json has no place in the current UI, so it is not loaded here.
type UiContentName = Exclude<ContentName, "work">

// The JSON files are validated against content/schema.ts at build time
// (scripts/validate-content.mjs), so the casts below are safe. Only types are imported from
// schema.ts, which keeps zod out of the browser bundle.
// Sorted once at module load: the data is static, so every call returns the same array.
const content: Pick<ContentMap, UiContentName> = {
  projects: sortProjects(projectsJson as unknown as ContentMap["projects"]),
  techStacks: sortTechStacks(techStacksJson as unknown as ContentMap["techStacks"]),
  timeline: sortTimeline(timelineJson as unknown as ContentMap["timeline"]),
  achievements: sortAchievements(achievementsJson as unknown as ContentMap["achievements"]),
}

export function useContent<N extends UiContentName>(name: N): Pick<ContentMap, UiContentName>[N] {
  return content[name]
}
