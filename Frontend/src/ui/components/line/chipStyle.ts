import type { LineCategory } from "../../../content/line"

// The filter chips of "My journey", shared with the toolkit's results (and SwatchMark, chips.tsx):
// a pill with a swatch (a short piece of line, or a stop mark) and a count.

export type Swatch = "edu" | "work" | "proj" | "hackathon" | "certificate"

// The swatches. On a pressed chip (ink background) they take the chip's text colour.
export const SWATCH: Record<Swatch, string> = {
  edu: "w-6 border-t-[5px] border-solid border-edu",
  work: "w-6 border-t-[5px] border-double border-work",
  proj: "w-6 border-t-[5px] border-solid border-proj",
  hackathon: "size-[13px] rounded-[3px] border-[3px] border-hack bg-fill",
  certificate: "size-[9px] rounded-full bg-cert",
}

export const CHIP_SWATCH: Record<LineCategory, Swatch> = { career: "work", edu: "edu", proj: "proj", hack: "hackathon", cert: "certificate" }

// A chip with nothing to show (the skill picked is used nowhere in its category) looks switched
// off: dashed and muted, still at full text contrast.
export const pill = (on: boolean, empty = false): string =>
  `tap inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold ${
    on ? "border-ink bg-ink text-bg" : empty ? "cursor-not-allowed border-dashed border-rule text-muted" : "border-rule text-ink hover:border-ink"
  }`
