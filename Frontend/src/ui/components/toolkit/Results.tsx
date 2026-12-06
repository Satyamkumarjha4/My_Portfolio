import type React from "react"
import { useLayoutEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { LINE_CATEGORIES, type LineCategory, type SkillResult } from "../../../content/line"
import { CHIP_SWATCH, pill } from "../line/chipStyle"
import { SwatchMark } from "../line/chips"
import { CATEGORY_LABEL } from "../line/query"
import { emptyNote, resultsNote, stops } from "./notes"
import { useEdgeFade } from "../../hooks/useEdgeFade"

interface Props {
  ref: React.Ref<HTMLDivElement>
  headingRef: React.Ref<HTMLHeadingElement>
  skill: string
  results: readonly SkillResult[] // every stop where the skill was used, newest first
  everything: boolean // "Everything" (else "Highlights": the major ones)
  only: readonly LineCategory[] // the categories picked; none = All
  onEverything: (everything: boolean) => void
  onOnly: (only: LineCategory[]) => void
  entering: boolean // the split view has just opened: the blocks wait for the panel to slide in
  animate: boolean
}

// The right-hand side of the toolkit's split view (under the chips on phones): where a skill was
// used, as blocks that open their case files. Highlights/Everything and the category chips
// (the journey's, with a count for this skill each) combine independently.
const Results: React.FC<Props> = ({ ref, headingRef, skill, results, everything, only, onEverything, onOnly, entering, animate }) => {
  const inCategories = only.length ? results.filter((r) => only.includes(r.category as LineCategory)) : results
  const shown = everything ? inCategories : inCategories.filter((r) => r.major)
  const list = useRef<HTMLOListElement>(null)
  const fadeFilters = useEdgeFade<HTMLDivElement>()

  const toggle = (c: LineCategory) => onOnly(only.includes(c) ? only.filter((x) => x !== c) : LINE_CATEGORIES.filter((x) => x === c || only.includes(x)))

  // New blocks come in one after another (35ms apart), and the list starts at its top.
  const key = `${skill}|${everything}|${only.join(",")}`
  useLayoutEffect(() => {
    const ol = list.current
    if (!ol) return
    ol.scrollTop = 0
    if (!animate) return
    ;[...ol.children].forEach((li, i) => {
      if (typeof li.animate !== "function") return
      li.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], {
        duration: 320,
        delay: Math.min(i, 10) * 35 + (entering ? 120 : 0),
        easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
        fill: "backwards",
      })
    })
    // The key says when the list changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <div ref={ref} data-results="" className="flex min-h-0 flex-col max-md:mt-3">
      <div className="border-b border-rule pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 ref={headingRef} tabIndex={-1} className="text-2xl leading-tight font-extrabold [font-stretch:112%] focus:outline-none">
            {stops(results.length)} where I used {skill}
          </h3>
          <div role="group" aria-label="How much to show" className="flex rounded-full border border-rule bg-card p-1">
            {(
              [
                [false, "Highlights"],
                [true, "Everything"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={everything === value}
                onClick={() => onEverything(value)}
                className={`tap h-[38px] rounded-full px-4 text-sm font-semibold ${everything === value ? "bg-ink text-bg" : "text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div ref={fadeFilters} role="group" aria-label="Filter these stops" className="chip-row -ml-0.5 flex gap-2 overflow-x-auto pt-3 pb-1 pl-0.5">
          <button type="button" aria-pressed={only.length === 0} onClick={() => onOnly([])} className={`${pill(only.length === 0)} h-9 text-[13px]`}>
            All
            <span className="font-mono text-[11px] opacity-70">{results.length}</span>
          </button>
          {LINE_CATEGORIES.map((c) => {
            const on = only.includes(c)
            const count = results.filter((r) => r.category === c).length
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                disabled={count === 0 && !on}
                onClick={() => toggle(c)}
                className={`${pill(on, count === 0)} h-9 text-[13px] disabled:opacity-70`}
              >
                <SwatchMark kind={CHIP_SWATCH[c]} on={on} />
                {CATEGORY_LABEL[c]}
                <span className="font-mono text-[11px] opacity-70">{count}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-1.5 font-mono text-xs text-muted">{resultsNote(only, everything, shown.length)}</p>
        {/* Says what the list holds now; only changes are read out. */}
        <p aria-live="polite" className="sr-only">
          {shown.length ? `${stops(results.length)} where I used ${skill}. ${shown.length} shown.` : emptyNote(skill, only, everything, inCategories.length)}
        </p>
      </div>

      <ol
        ref={list}
        data-lenis-prevent=""
        aria-label={`Where I used ${skill}, newest first`}
        className="m-0 grid list-none content-start gap-2.5 p-0 pt-4 pb-12 md:min-h-0 md:flex-1 md:overflow-y-auto md:[scrollbar-width:thin] md:mask-[linear-gradient(to_bottom,transparent_0,#000_16px,#000_calc(100%-48px),transparent)]"
      >
        {shown.length ? (
          shown.map((r) => (
            <li key={r.key}>
              <Link
                to={r.path}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-[14px] border border-rule bg-card px-[18px] py-3.5 text-ink no-underline transition-[translate,box-shadow,border-color] duration-180 ease-[ease] hover:border-ink hover:shadow-[0_10px_24px_-14px_rgb(0_0_0/0.3)] focus-visible:border-ink motion-safe:hover:-translate-y-0.5 motion-safe:focus-visible:-translate-y-0.5"
              >
                <span className="col-span-full font-mono text-[11px] tracking-[0.06em] text-muted">{r.tag}</span>
                <span className="min-w-0 text-[17px] leading-[1.2] font-bold [font-stretch:106%]">{r.title}</span>
                <span className="font-mono text-xs text-muted">{r.when}</span>
              </Link>
            </li>
          ))
        ) : (
          <li className="py-6 text-muted">{emptyNote(skill, only, everything, inCategories.length)}</li>
        )}
      </ol>
    </div>
  )
}

export default Results
