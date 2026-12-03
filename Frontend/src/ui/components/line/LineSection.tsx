import type React from "react"
import { useMemo } from "react"
import { site } from "../../../config/site"
import { buildLine, LINE_CATEGORIES, type LineCategory } from "../../../content/line"
import { PAGE } from "../shell/page"
import LineGraph from "./LineGraph"
import { LINE_CONTENT, monthOf } from "./data"
import { CATEGORY_LABEL as LABEL, filterNote, toggleCategory, useLineQuery } from "./query"

// Swatches for the chips and the legend: a short piece of line, or a stop mark. On a pressed
// chip (ink background) they take the chip's text colour.
type Swatch = "main" | "edu" | "work" | "proj" | "milestone" | "hackathon" | "certificate"
const SWATCH: Record<Swatch, string> = {
  main: "w-6 border-t-[5px] border-solid border-main",
  edu: "w-6 border-t-[5px] border-solid border-edu",
  work: "w-6 border-t-[5px] border-double border-work",
  proj: "w-6 border-t-[5px] border-solid border-proj",
  milestone: "size-[13px] rounded-full border-[3px] border-main bg-fill",
  hackathon: "size-[13px] rounded-[3px] border-[3px] border-hack bg-fill",
  certificate: "size-[9px] rounded-full bg-cert",
}
const CHIP_SWATCH: Record<LineCategory, Swatch> = { career: "work", edu: "edu", proj: "proj", hack: "hackathon", cert: "certificate" }
const LEGEND: [Swatch, string][] = [
  ["main", "Main line"],
  ["edu", "Education"],
  ["work", "Work"],
  ["proj", "Projects"],
  ["milestone", "Milestone"],
  ["hackathon", "Hackathon"],
  ["certificate", "Certificate"],
]

const SwatchMark: React.FC<{ kind: Swatch; on?: boolean }> = ({ kind, on }) => (
  <span aria-hidden="true" className={`inline-block shrink-0 ${SWATCH[kind]} ${on ? "border-current! bg-transparent!" : ""}`} />
)

const pill = (on: boolean) =>
  `inline-flex h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold sm:h-10 ${on ? "border-ink bg-ink text-bg" : "border-rule bg-transparent text-ink hover:border-ink"}`

const headingClass = "font-extrabold tracking-[-0.015em] [font-stretch:118%] focus:outline-none"

// The line: its header, the filters (kept in the URL, see query.ts) and the graph.
// `now` ("YYYY-MM") is today's month unless a test passes one.
const LineSection: React.FC<{ now?: string }> = ({ now }) => {
  const [query, update] = useLineQuery()
  const month = now ?? monthOf(new Date())
  const line = useMemo(
    () =>
      buildLine(LINE_CONTENT, {
        now: month,
        filter: query.show,
        skill: query.skill,
        detail: query.everything ? "everything" : "highlights",
      }),
    [month, query],
  )
  // Entries shown, as the chips count them: not "Now", and a promotion is part of its job.
  const shown = line.rows.filter((r) => (r.type === "stop" || r.type === "branch") && r.card.source !== "now").length
  const total = LINE_CATEGORIES.reduce((n, c) => n + line.counts[c], 0)
  const all = query.show.length === 0

  return (
    <section id="line" aria-labelledby="line-heading" className={`${PAGE} pt-10 pb-14`}>
      <div className="mb-[18px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="line-heading" tabIndex={-1} data-section-heading className={`text-[44px] leading-none ${headingClass}`}>
            The line
          </h2>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-normal text-muted">{site.lineIntro}</p>
        </div>
        <div role="group" aria-label="How much to show" className="flex rounded-full border border-rule bg-card p-1">
          {(
            [
              [false, "Highlights"],
              [true, "Everything"],
            ] as const
          ).map(([everything, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={query.everything === everything}
              onClick={() => query.everything !== everything && update({ everything })}
              className={`h-11 rounded-full px-4 text-sm font-semibold sm:h-[38px] ${query.everything === everything ? "bg-ink text-bg" : "text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Filter the line" className="mb-4 flex flex-wrap gap-2">
        <button type="button" aria-pressed={all} onClick={() => !all && update({ show: [] })} className={pill(all)}>
          All
          <span className="font-mono text-[11px] opacity-70">{total}</span>
        </button>
        {LINE_CATEGORIES.map((c) => {
          const on = query.show.includes(c)
          return (
            <button key={c} type="button" aria-pressed={on} onClick={() => update({ show: toggleCategory(query.show, c) })} className={pill(on)}>
              <SwatchMark kind={CHIP_SWATCH[c]} on={on} />
              {LABEL[c]}
              <span className="font-mono text-[11px] opacity-70">{line.counts[c]}</span>
            </button>
          )
        })}
      </div>

      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <p className="font-mono text-xs text-muted">{filterNote(query)}</p>
        {query.skill && (
          <button
            type="button"
            onClick={() => update({ skill: null })}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-ink px-3 font-mono text-xs text-ink sm:h-8"
          >
            Clear skill <span aria-hidden="true">×</span>
          </button>
        )}
      </div>
      {/* Says how many entries a filter left; only changes are read out. */}
      <p aria-live="polite" className="sr-only">
        {line.empty ? "No entries match this filter." : `Showing ${shown} ${shown === 1 ? "entry" : "entries"}.`}
      </p>

      <ul aria-label="Legend" className="mb-7 flex list-none flex-wrap gap-x-[18px] gap-y-2 border-y border-rule py-3.5">
        {LEGEND.map(([kind, label]) => (
          <li key={kind} className="inline-flex items-center gap-2 font-mono text-xs text-muted">
            <SwatchMark kind={kind} />
            {label}
          </li>
        ))}
      </ul>

      {line.empty && (
        <div className="mb-6 rounded-[4px] border border-dashed border-rule px-4 py-5">
          <p className="text-[15px]">Nothing on the line matches this filter.</p>
          <button
            type="button"
            onClick={() => update({ show: [], skill: null })}
            className="mt-3 inline-flex h-11 items-center rounded-full border border-ink px-4 text-sm font-semibold text-ink sm:h-10"
          >
            Clear the filters
          </button>
        </div>
      )}

      <LineGraph line={line} />
    </section>
  )
}

export default LineSection
