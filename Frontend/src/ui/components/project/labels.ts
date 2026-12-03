import type { Project } from "../../../content/schema"
import { periodText } from "../../../content/derive"

export const STATUS_LABEL: Record<NonNullable<Project["status"]>, string> = {
  live: "Live",
  completed: "Completed",
  "in-progress": "In progress",
  archived: "Archived",
}

export const STATUS_STYLE: Record<NonNullable<Project["status"]>, string> = {
  live: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  completed: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
  "in-progress": "border-amber-500/40 bg-amber-500/10 text-amber-300",
  archived: "border-gray-500/40 bg-gray-500/10 text-gray-300",
}

const TYPE_LABEL: Record<NonNullable<Project["projectType"]>, string> = {
  personal: "Personal project",
  academic: "Academic project",
  hackathon: "Hackathon",
  internship: "Internship",
  freelance: "Freelance",
  "open-source": "Open source",
}

export const hasText = (value: string | null | undefined): value is string => typeof value === "string" && value.trim() !== ""

const teamLabel = (size: number | undefined): string | null =>
  size === undefined ? null : size === 1 ? "Solo" : `${size} people`

export interface GlanceRow {
  label: string
  value: string
}

// The "At a glance" facts other than the tech stack. Empty when none of them is set.
export const glanceRows = (p: Project): GlanceRow[] =>
  [
    hasText(p.role) ? { label: "Role", value: p.role } : null,
    periodText(p) ? { label: "Period", value: periodText(p) } : null,
    teamLabel(p.teamSize) ? { label: "Team", value: teamLabel(p.teamSize) as string } : null,
    p.status ? { label: "Status", value: STATUS_LABEL[p.status] } : null,
    p.projectType ? { label: "Type", value: TYPE_LABEL[p.projectType] } : null,
  ].filter((row): row is GlanceRow => row !== null)
