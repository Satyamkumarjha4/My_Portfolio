import { Briefcase, GraduationCap, Trophy, type LucideIcon } from "lucide-react"

export type TimelineKind = "EDUCATION" | "WORK" | "HACKATHON"

export interface TypeToken {
  label: string // "Education"
  plural: string // for the filter chip and the spoken count: "hackathons"
  chip: string // chip text: "Hackathons"
  Icon: LucideIcon
  node: string // background of the dot on the rail
  ring: string // ring on the dot of a current entry
  badge: string // the remarks badge
  text: string // accent text
}

// One colour and icon per kind of entry. Whole class names, so Tailwind finds them.
export const TYPE_TOKENS: Record<TimelineKind, TypeToken> = {
  EDUCATION: {
    label: "Education",
    plural: "education entries",
    chip: "Education",
    Icon: GraduationCap,
    node: "bg-indigo-500",
    ring: "ring-4 ring-indigo-300/30",
    badge: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
    text: "text-indigo-400",
  },
  WORK: {
    label: "Work",
    plural: "work entries",
    chip: "Work",
    Icon: Briefcase,
    node: "bg-emerald-500",
    ring: "ring-4 ring-emerald-300/30",
    badge: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    text: "text-emerald-400",
  },
  HACKATHON: {
    label: "Hackathon",
    plural: "hackathons",
    chip: "Hackathons",
    Icon: Trophy,
    node: "bg-amber-500",
    ring: "ring-4 ring-amber-300/30",
    badge: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    text: "text-amber-400",
  },
}

export const TYPE_ORDER: readonly TimelineKind[] = ["EDUCATION", "WORK", "HACKATHON"]
