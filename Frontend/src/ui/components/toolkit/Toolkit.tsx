import type React from "react"
import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { Link } from "react-router-dom"
import { sameSkill, skillStops, skillUsage, type SkillStop } from "../../../content/line"
import { caseFilePath, entryPath } from "../../../content/routes"
import { useMediaQuery } from "../../hooks/useMediaQuery"
import { LINE_CONTENT, TOOLKIT } from "../line/data"
import { Arrow } from "../line/LineGraph"
import { PAGE } from "../shell/page"
import { resultsTitle, stopsWord, useToolkitQuery, type ToolkitQuery } from "./query"

const headingClass = "font-extrabold tracking-[-0.015em] [font-stretch:118%] focus:outline-none"

// The group listed as plain text: skills that are on no stop of the line.
const ALSO = "also familiar"
const GROUPS = TOOLKIT.filter((g) => g.name.toLowerCase() !== ALSO)
const ALSO_GROUP = TOOLKIT.find((g) => g.name.toLowerCase() === ALSO)
const SKILLS = GROUPS.flatMap((g) => g.skills)

// The grid and the split view move between each other in this long (FLIP: transforms and opacity
// only); switching skills inside the split crossfades the results.
const MOVE_MS = 350
const FADE_MS = 180
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)"

const pathOf = (s: SkillStop) => (s.file ? caseFilePath(s.ref, s.file) : entryPath(s))

// Where everything that moves is, relative to the section (so a scroll in between does not count).
const measure = (root: HTMLElement) => {
  const base = root.getBoundingClientRect()
  const rects = new Map<string, { x: number; y: number }>()
  for (const el of root.querySelectorAll<HTMLElement>("[data-flip]")) {
    const r = el.getBoundingClientRect()
    rects.set(el.dataset.flip as string, { x: r.left - base.left, y: r.top - base.top })
  }
  return rects
}

// Scrolls `box` (the split view's list of skills, or the phone's row) just enough to show `el`.
const keepInView = (box: HTMLElement, el: HTMLElement) => {
  const b = box.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  if (box.scrollHeight > box.clientHeight + 1) {
    if (r.top < b.top + 8) box.scrollTop -= b.top + 8 - r.top
    else if (r.bottom > b.bottom - 8) box.scrollTop += r.bottom - b.bottom + 8
  }
  if (box.scrollWidth > box.clientWidth + 1) {
    if (r.left < b.left + 16) box.scrollLeft -= b.left + 16 - r.left
    else if (r.right > b.right - 16) box.scrollLeft += r.right - b.right + 16
  }
}

const StopBlock: React.FC<{ stop: SkillStop }> = ({ stop }) => (
  <Link
    to={pathOf(stop)}
    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-xl border border-rule bg-card px-4 py-3.5 text-ink no-underline transition-[border-color,translate] duration-180 ease-[ease] hover:border-ink focus-visible:border-ink motion-safe:hover:translate-x-1 sm:px-5"
  >
    <span className="min-w-0">
      <span className="block font-mono text-[11px] tracking-[0.06em] text-muted">{stop.tag}</span>
      <span className="mt-1 block text-[17px] leading-[1.25] font-bold [font-stretch:106%]">{stop.title}</span>
      <span className="mt-1.5 block font-mono text-xs text-muted">{stop.when}</span>
    </span>
    <Arrow />
  </Link>
)

// "My toolkit": the skills, grouped as in the content, each with the number of stops that used it
// (no self-ratings). Picking a skill opens the split view: the skills become a compact list on the
// left (on phones: one row of chips that stays at the top), and the right lists the stops where I
// used it, newest first, each opening its case file: Highlights (the major ones) or Everything.
// "× Close", the same skill again, or Escape goes back to the grid. The state is in the URL
// (?tk=Python&tkview=all, see query.ts), so Back and Forward step through it.
//
// Focus: to the results' heading when the split view opens (a polite live region says the count),
// back to the skill's chip when it closes.
const Toolkit: React.FC = () => {
  const [query, update] = useToolkitQuery(SKILLS)
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")
  const uses = useMemo(() => skillUsage(LINE_CONTENT), [])
  const split = query.skill !== null
  const stops = useMemo(() => (query.skill ? skillStops(LINE_CONTENT, query.skill) : []), [query.skill])
  const shown = query.everything ? stops : stops.filter((s) => s.major)

  const section = useRef<HTMLElement>(null)
  const skillsBox = useRef<HTMLDivElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  // Before a change of view: where things were (FLIP), and where focus goes after it.
  const before = useRef<ReturnType<typeof measure> | null>(null)
  const focusNext = useRef<"results" | { chip: string } | null>(null)

  const change = (next: ToolkitQuery, focus: typeof focusNext.current) => {
    if (section.current && !reduced && (next.skill !== null) !== split) before.current = measure(section.current)
    focusNext.current = focus
    update(next)
  }
  const close = () => query.skill && change({ skill: null, everything: false }, { chip: query.skill })
  const pick = (skill: string) => {
    if (query.skill && sameSkill(query.skill, skill)) close()
    // A new skill in the split view keeps Highlights or Everything; from the grid it starts on Highlights.
    else change({ skill, everything: split && query.everything }, split ? null : "results")
  }

  // Into the split view and back: the selected chip in view, then every chip and group name glides
  // from where it was; the results come in from the right.
  const wasSplit = useRef(split)
  useLayoutEffect(() => {
    const root = section.current
    const box = skillsBox.current
    if (!root || !box) return
    const chip = query.skill ? box.querySelector<HTMLElement>(`[data-skill="${CSS.escape(query.skill)}"]`) : null
    if (chip) keepInView(box, chip)

    const opened = split !== wasSplit.current
    wasSplit.current = split
    const first = before.current
    before.current = null
    if (reduced || typeof Element.prototype.animate !== "function") return
    if (opened && first) {
      const last = measure(root)
      for (const el of root.querySelectorAll<HTMLElement>("[data-flip]")) {
        const a = first.get(el.dataset.flip as string)
        const b = last.get(el.dataset.flip as string)
        if (!a || !b || (Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1)) continue
        el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: "none" }], { duration: MOVE_MS, easing: EASE })
      }
      if (split) results.current?.animate([{ opacity: 0, transform: "translateX(24px)" }, { opacity: 1, transform: "none" }], { duration: MOVE_MS, easing: EASE })
    } else if (split && !opened) {
      results.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" })
    }
  }, [split, query.skill, reduced])

  // Focus after a change made here. Back and Forward leave it where it is, unless the element that
  // had it went away with the split view: then it goes to the chip of the skill that was open.
  const focusInside = useRef(false)
  const lastSkill = useRef(query.skill)
  useEffect(() => {
    const next = focusNext.current
    focusNext.current = null
    const previous = lastSkill.current
    lastSkill.current = query.skill
    const chipOf = (skill: string) => skillsBox.current?.querySelector<HTMLElement>(`[data-skill="${CSS.escape(skill)}"]`)
    if (next === "results") {
      const top = section.current?.getBoundingClientRect().top ?? 0
      if (top < 0) section.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" })
      resultsHeading.current?.focus({ preventScroll: true })
    } else if (next) {
      chipOf(next.chip)?.focus({ preventScroll: true })
    } else if (!split && previous && focusInside.current && (!document.activeElement || document.activeElement === document.body)) {
      chipOf(previous)?.focus({ preventScroll: true })
    }
  }, [query, split, reduced])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && split) {
      e.preventDefault()
      close()
    }
  }

  return (
    <section
      ref={section}
      id="toolkit"
      aria-labelledby="toolkit-heading"
      onKeyDown={onKeyDown}
      onFocus={() => (focusInside.current = true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focusInside.current = false
      }}
      className={`${PAGE} pt-14 pb-16`}
    >
      <div className="flex items-end justify-between gap-4 border-t-2 border-ink pt-[18px]">
        <h2 id="toolkit-heading" tabIndex={-1} data-section-heading className={`text-[36px] leading-none sm:text-[44px] ${headingClass}`}>
          My toolkit
        </h2>
        {split && (
          <button
            type="button"
            onClick={close}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-rule px-4 text-sm font-semibold text-ink hover:border-ink"
          >
            <span aria-hidden="true">×</span> Close
          </button>
        )}
      </div>
      <p className="mt-2.5 max-w-[72ch] text-[15px] leading-normal text-muted">
        No self-ratings. The number is how many stops used it. Pick a skill to see them.
      </p>

      <div
        data-view={split ? "split" : "grid"}
        className={split ? "mt-6 md:mt-8 md:grid md:h-[min(640px,calc(100svh-210px))] md:min-h-[420px] md:grid-cols-[300px_minmax(0,1fr)] md:gap-10" : "mt-8"}
      >
        <div
          ref={skillsBox}
          data-tk-skills=""
          className={
            split
              ? // Phones: one row of chips that scrolls sideways and stays at the top of the toolkit.
                // From md: a compact list that scrolls by itself.
                "sticky top-0 z-10 -mx-4 flex gap-2 overflow-x-auto bg-bg px-4 py-2.5 [scrollbar-width:thin] sm:-mx-6 sm:px-6 md:static md:mx-0 md:flex-col md:gap-5 md:overflow-x-visible md:overflow-y-auto md:px-0 md:py-1 md:pr-3"
              : "grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-x-9 gap-y-7"
          }
        >
          {GROUPS.map((group) => (
            <div key={group.name} className={split ? "flex shrink-0 md:block" : undefined}>
              <h3
                data-flip={`group:${group.name}`}
                className={
                  split
                    ? "max-md:sr-only md:border-b md:border-rule md:pb-1.5 md:font-mono md:text-[11px] md:font-normal md:tracking-[0.08em] md:text-muted md:uppercase"
                    : "border-b border-rule pb-2 font-mono text-xs font-normal tracking-[0.08em] text-muted uppercase"
                }
              >
                {group.name}
              </h3>
              <ul className={`flex list-none gap-2 p-0 ${split ? "flex-nowrap md:mt-2.5 md:flex-wrap" : "mt-3.5 flex-wrap"}`}>
                {group.skills.map((skill) => {
                  const count = uses(skill)
                  const on = query.skill !== null && sameSkill(query.skill, skill)
                  return (
                    <li key={skill} className="shrink-0">
                      <button
                        type="button"
                        data-flip={`skill:${skill}`}
                        data-skill={skill}
                        aria-pressed={on}
                        aria-disabled={count === 0 && !on ? true : undefined}
                        onClick={() => (count > 0 || on) && pick(skill)}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-[15px] font-medium whitespace-nowrap ${
                          on
                            ? "border-ink bg-ink text-bg"
                            : count
                              ? "border-rule bg-bg text-ink hover:border-ink"
                              : "cursor-default border-dashed border-rule text-muted"
                        }`}
                      >
                        {/* Read as "Python 15 stops": the visible text, then what the number means. */}
                        {skill}
                        {count > 0 && (
                          <span className="font-mono text-[11px] opacity-70">
                            {" "}
                            {count}
                            <span className="sr-only"> {stopsWord(count)}</span>
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {ALSO_GROUP && ALSO_GROUP.skills.length > 0 && (
            <p data-flip="also" className={`text-[15px] text-muted ${split ? "max-md:hidden md:text-sm" : "col-span-full mt-2"}`}>
              <span className="font-mono text-xs tracking-[0.08em] uppercase">{ALSO_GROUP.name}:</span> {ALSO_GROUP.skills.join(", ")}
            </p>
          )}
        </div>

        {split && query.skill && (
          <div
            ref={results}
            data-tk-results=""
            className="pt-5 md:min-h-0 md:overflow-y-auto md:pt-4 md:pr-2 md:pb-12 md:[mask-image:linear-gradient(to_bottom,transparent_0,#000_16px,#000_calc(100%-48px),transparent_100%)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <h3 ref={resultsHeading} tabIndex={-1} className={`text-[24px] leading-tight sm:text-[28px] ${headingClass}`}>
                {resultsTitle(shown.length, query.skill)}
              </h3>
              <div role="group" aria-label="Which stops to show" className="flex rounded-full border border-rule bg-card p-0.5">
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
                    onClick={() => query.everything !== everything && query.skill && change({ skill: query.skill, everything }, null)}
                    className={`h-10 rounded-full px-3.5 text-sm font-semibold ${query.everything === everything ? "bg-ink text-bg" : "text-ink"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {shown.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-rule px-4 py-5">
                <p className="text-[15px]">None of the highlights used {query.skill}.</p>
                <button
                  type="button"
                  onClick={() => query.skill && change({ skill: query.skill, everything: true }, null)}
                  className="mt-3 inline-flex h-11 items-center rounded-full border border-ink px-4 text-sm font-semibold text-ink"
                >
                  Show everything ({stops.length})
                </button>
              </div>
            ) : (
              <ol aria-label={`Stops where I used ${query.skill}, newest first`} className="mt-5 flex list-none flex-col gap-2.5 p-0">
                {shown.map((stop) => (
                  <li key={stop.key}>
                    <StopBlock stop={stop} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Says how many stops the skill has, when the split view opens or changes. */}
      <p aria-live="polite" className="sr-only">
        {split && query.skill ? `${resultsTitle(shown.length, query.skill)}.` : ""}
      </p>
    </section>
  )
}

export default Toolkit
