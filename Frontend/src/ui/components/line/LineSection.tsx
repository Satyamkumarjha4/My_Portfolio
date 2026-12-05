import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { site } from "../../../config/site"
import { buildLine, LINE_CATEGORIES, type LineCategory } from "../../../content/line"
import { useMediaQuery } from "../../hooks/useMediaQuery"
import { PAGE } from "../shell/page"
import LineGraph from "./LineGraph"
import { LINE_CONTENT } from "./data"
import { CATEGORY_LABEL as LABEL, filterNote, PINNED, toggleCategory, useLineQuery } from "./query"

// Swatches for the chips: a short piece of line, or a stop mark. On a pressed chip (ink
// background) they take the chip's text colour.
type Swatch = "edu" | "work" | "proj" | "hackathon" | "certificate"
const SWATCH: Record<Swatch, string> = {
  edu: "w-6 border-t-[5px] border-solid border-edu",
  work: "w-6 border-t-[5px] border-double border-work",
  proj: "w-6 border-t-[5px] border-solid border-proj",
  hackathon: "size-[13px] rounded-[3px] border-[3px] border-hack bg-fill",
  certificate: "size-[9px] rounded-full bg-cert",
}
const CHIP_SWATCH: Record<LineCategory, Swatch> = { career: "work", edu: "edu", proj: "proj", hack: "hackathon", cert: "certificate" }
// What the rail's lines and marks mean, for screen readers (the chips show the swatches).
const LEGEND = [
  "Main line: a solid line, dashed after Now",
  "Education: a solid line",
  "Work: a double line",
  "Projects: a solid line in the accent colour",
  "Milestone: a ring",
  "Hackathon: a square",
  "Certificate: a dot",
]

const SwatchMark: React.FC<{ kind: Swatch; on?: boolean }> = ({ kind, on }) => (
  <span aria-hidden="true" className={`inline-block shrink-0 ${SWATCH[kind]} ${on ? "border-current! bg-transparent!" : ""}`} />
)

// A chip with nothing to show (the skill picked is used nowhere in its category) looks switched
// off: dashed and muted, still at full text contrast, and still focusable.
const pill = (on: boolean, empty = false) =>
  `inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold ${
    on ? "border-ink bg-ink text-bg" : empty ? "cursor-default border-dashed border-rule text-muted" : "border-rule text-ink hover:border-ink"
  }`

const headingClass = "font-extrabold tracking-[-0.015em] [font-stretch:118%] focus:outline-none"

// "My journey", the line: its header, the filters (kept in the URL, see query.ts) and the graph.
// "Now" is site.asOf, the same for every visitor.
//
// On a large enough screen (PINNED) the section is one window tall (the hero's snap, see
// hooks/useHeroSnap.ts, brings its top to the top of the window): the header stays put, kept
// compact, and the timeline scrolls inside it, under soft fades. Reaching either end of the list carries on
// scrolling the page. Elsewhere the page scrolls as usual, and the header is a compact bar that
// sticks to the top of the window while the line is on screen.
const LineSection: React.FC = () => {
  const [query, update] = useLineQuery()
  const pinned = useMediaQuery(PINNED)
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")
  const section = useRef<HTMLElement>(null)
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  const line = useMemo(
    () =>
      buildLine(LINE_CONTENT, {
        filter: query.show,
        skill: query.skill,
        detail: query.everything ? "everything" : "highlights",
      }),
    [query],
  )
  // Entries shown, as the chips count them: not "Now", and a promotion is part of its job.
  const shown = line.rows.filter((r) => (r.type === "stop" || r.type === "branch") && r.card.source !== "now").length
  const total = LINE_CATEGORIES.reduce((n, c) => n + line.counts[c], 0)
  const all = query.show.length === 0

  // A new filter starts the list at its top: inside the timeline when it scrolls by itself,
  // otherwise by bringing the top of the section back if the page is already past it.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (pinned) {
      if (scroller) scroller.scrollTop = 0
      return
    }
    const top = section.current?.getBoundingClientRect().top ?? 0
    if (top < 0) section.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" })
    // Only a change of the filters moves anything (not the layout switching, not a new scroller).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line])

  const intro = <p className="mt-1.5 max-w-[70ch] text-[15px] leading-snug text-muted pin:max-w-none">{site.journeyIntro}</p>

  return (
    <section
      ref={section}
      id="journey"
      aria-labelledby="journey-heading"
      className={`${PAGE} pt-8 pb-14 pin:flex pin:h-svh pin:flex-col pin:pt-5 pin:pb-0`}
    >
      {/* The header. Unboxed below the pinned layout, so the bar inside can stick for the whole section. */}
      <div className="contents pin:block pin:flex-none pin:border-b pin:border-rule pin:pb-2">
        {/* Phones and short screens: this part sticks to the top of the window. */}
        <div
          data-line-bar=""
          className="sticky top-0 z-20 -mx-4 bg-bg px-4 pt-2.5 pb-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-linear-to-b after:from-bg after:to-transparent sm:-mx-6 sm:px-6 pin:static pin:mx-0 pin:bg-transparent pin:p-0 pin:after:hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pin:items-end">
            <div className="min-w-0">
              <h2 id="journey-heading" tabIndex={-1} data-section-heading className={`text-[22px] leading-none pin:text-[36px] ${headingClass}`}>
                My journey
              </h2>
              {pinned && intro}
            </div>
            <div role="group" aria-label="How much to show" className="flex rounded-full border border-rule bg-card p-0.5 pin:p-1">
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
                  className={`h-9 rounded-full px-3 text-[13px] font-semibold pin:h-[38px] pin:px-4 pin:text-sm ${query.everything === everything ? "bg-ink text-bg" : "text-ink"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter my journey"
            className="-mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:-mx-6 sm:px-6 pin:mx-0 pin:mt-3 pin:flex-wrap pin:overflow-visible pin:p-0"
          >
            <button type="button" aria-pressed={all} onClick={() => !all && update({ show: [] })} className={pill(all)}>
              All
              <span className="font-mono text-[11px] opacity-70">{total}</span>
            </button>
            {LINE_CATEGORIES.map((c) => {
              const on = query.show.includes(c)
              const empty = line.counts[c] === 0 && !on
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  aria-disabled={empty || undefined}
                  onClick={() => !empty && update({ show: toggleCategory(query.show, c) })}
                  className={pill(on, empty)}
                >
                  <SwatchMark kind={CHIP_SWATCH[c]} on={on} />
                  {LABEL[c]}
                  <span className="font-mono text-[11px] opacity-70">{line.counts[c]}</span>
                </button>
              )
            })}
          </div>
        </div>

        {!pinned && intro}
        <div className="mt-2 flex min-h-8 flex-wrap items-center gap-2.5 pin:mt-1.5">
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
          {line.empty
            ? "No entries match this filter."
            : `Showing ${shown} ${shown === 1 ? "entry" : "entries"}${query.skill ? ` where I used ${query.skill}` : ""}.`}
        </p>
        <ul aria-label="Legend" className="sr-only">
          {LEGEND.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>

      {/* The timeline. Scrolls by itself when pinned (so it can be focused and scrolled with the keys). */}
      <div
        ref={setScroller}
        role="region"
        aria-label="Timeline"
        tabIndex={pinned ? 0 : undefined}
        data-line-scroll=""
        className="pt-5 pin:min-h-0 pin:flex-1 pin:overflow-x-hidden pin:overflow-y-auto pin:overscroll-auto pin:pt-4 pin:pr-3 pin:pb-[72px] pin:[scrollbar-width:thin] pin:mask-[linear-gradient(to_bottom,transparent_0,#000_40px,#000_calc(100%-64px),transparent_100%)]"
      >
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

        <LineGraph line={line} root={pinned ? scroller : null} />
      </div>
    </section>
  )
}

export default LineSection
