import { Award, BadgeCheck, Code, Medal, type LucideIcon } from "lucide-react"
import type { Achievement } from "../../content/schema"

export type AchievementCategory = Achievement["category"]

export const CATEGORY_ORDER: readonly AchievementCategory[] = ["certification", "hackathon", "award", "other"]

export const CATEGORY_LABEL: Record<AchievementCategory, { chip: string; plural: string; Icon: LucideIcon }> = {
  certification: { chip: "Certifications", plural: "certifications", Icon: BadgeCheck },
  hackathon: { chip: "Hackathons", plural: "hackathons", Icon: Code },
  award: { chip: "Awards", plural: "awards", Icon: Medal },
  other: { chip: "Other", plural: "other achievements", Icon: Award },
}

// "May 2025". Dates are stored as UTC midnight, so format them in UTC or the month can slip.
export const formatMonthYear = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
