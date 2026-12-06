import type React from "react"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { skillResults, type LineCategory } from "../../../content/line"
import { useMediaQuery } from "../../hooks/useMediaQuery"
import { useEdgeFade } from "../../hooks/useEdgeFade"
import { glideTo, sectionY } from "../../utils/glide"
import { LINE_CONTENT, TOOLKIT } from "../line/data"
import { PAGE } from "../shell/page"
import Results from "./Results"

const headingClass = "font-extrabold tracking-[-0.015em] [font-stretch:118%] focus:outline-none"

// The group listed as plain text: skills that are on no stop of the line.
const ALSO = "also familiar"
// Where the split view has two columns; below it, a row of chips over the results.
const WIDE = "(min-width: 768px)"
// The groups move into their column (FLIP) and the results slide in, this long.
const MOVE_MS = 420
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)"

// Scrolls `el` to the middle of its own scrolling row or column, without moving the page.
const keepInView = (el: HTMLElement | null) => {
  const box = el?.closest<HTMLElement>("[data-skill-scroll]")
  if (!el || !box) return
  const a = el.getBoundingClientRect()
  const b = box.getBoundingClientRect()
  box.scrollLeft += a.left - b.left - (box.clientWidth - a.width) / 2
  box.scrollTop += a.top - b.top - (box.clientHeight - a.height) / 2
}

type Change = "opened" | "switched" | "closed"

// "My toolkit": the skills, grouped as in the content, each with the number of stops that use it
// (no self-ratings). Tapping a skill opens the split view: the groups move into a column on the
// left (one row of chips on phones) and the stops where it was used come in on the right
// (Results.tsx). The same skill again, "Close" or Escape go back to the grid, with focus on the skill.
const Toolkit: React.FC = () => {
  const wide = useMediaQuery(WIDE)
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")
  const fadeSkills = useEdgeFade<HTMLUListElement>()
  const resultsOf = useMemo(() => skillResults(LINE_CONTENT), [])
  const groups = useMemo(() => TOOLKIT.filter((g) => g.name.toLowerCase() !== ALSO), [])
  const also = TOOLKIT.find((g) => g.name.toLowerCase() === ALSO)
  const counts = useMemo(() => new Map(groups.flatMap((g) => g.skills).map((s) => [s, resultsOf(s).length])), [groups, resultsOf])

  const [skill, setSkill] = useState<string | null>(null)
  const [everything, setEverything] = useState(false)
  const [only, setOnly] = useState<LineCategory[]>([])
  // What the last click did, for the effect below (and the results' entrance).
  const [change, setChange] = useState<{ what: Change; skill: string } | null>(null)

  const section = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const resultsBox = useRef<HTMLDivElement>(null)
  // The groups' places before the layout changes (FLIP).
  const first = useRef<Map<string, DOMRect> | null>(null)

  const animate = wide && !reduced
  const measure = () => {
    first.current = animate
      ? new Map([...(section.current?.querySelectorAll<HTMLElement>("[data-group]") ?? [])].map((el) => [el.dataset.group as string, el.getBoundingClientRect()]))
      : null
  }

  const close = () => {
    if (!skill) return
    measure()
    setChange({ what: "closed", skill })
    setSkill(null)
  }
  const open = (name: string) => {
    if (skill === name) return close()
    if (!skill) measure()
    setChange({ what: skill ? "switched" : "opened", skill: name })
    setSkill(name)
    setEverything(false)
    setOnly([])
  }

  // After the layout changed: the groups glide from where they were, the results slide in, the page
  // brings the toolkit under the top bar, and focus goes where the reader expects it.
  useLayoutEffect(() => {
    if (!change) return
    const before = first.current
    first.current = null
    if (before) {
      for (const el of section.current?.querySelectorAll<HTMLElement>("[data-group]") ?? []) {
        const was = before.get(el.dataset.group as string)
        if (!was || typeof el.animate !== "function") continue
        const now = el.getBoundingClientRect()
        el.animate([{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)`, opacity: 0.6 }, { transform: "none", opacity: 1 }], {
          duration: MOVE_MS,
          easing: EASE,
        })
      }
    }
    const buttons = [...(section.current?.querySelectorAll<HTMLElement>("[data-skill]") ?? [])]
    if (change.what === "closed") {
      buttons.find((b) => b.dataset.skill === change.skill)?.focus({ preventScroll: true })
      return
    }
    if (change.what === "opened") {
      const box = resultsBox.current
      if (animate && box && typeof box.animate === "function") {
        box.animate([{ opacity: 0, transform: "translateX(32px)" }, { opacity: 1, transform: "none" }], { duration: MOVE_MS, easing: EASE })
      }
      const y = sectionY("toolkit")
      if (y !== null) glideTo(y)
      heading.current?.focus({ preventScroll: true })
    }
    keepInView(buttons.find((b) => b.dataset.skill === change.skill) ?? null)
    // Only a click changes anything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [change])

  // The split view fills the window under the top bar and the toolkit's heading: the heading's
  // height (it wraps differently at each width) is measured into --tk-head.
  useLayoutEffect(() => {
    const el = section.current
    const box = el?.querySelector<HTMLElement>("[data-split-box]")
    if (!el || !box || !skill) return
    const measure = () => el.style.setProperty("--tk-head", `${Math.ceil(box.getBoundingClientRect().top - el.getBoundingClientRect().top)}px`)
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [skill])

  // Escape closes the split view while focus is anywhere in the toolkit.
  useEffect(() => {
    const el = section.current
    if (!el || !skill) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      close()
    }
    el.addEventListener("keydown", onKey)
    return () => el.removeEventListener("keydown", onKey)
  })

  const split = skill !== null
  const chip = (name: string, compact: boolean) => {
    const count = counts.get(name) ?? 0
    const on = skill === name
    return (
      <button
        type="button"
        data-skill={name}
        aria-pressed={on}
        aria-disabled={count === 0 && !on ? true : undefined}
        onClick={() => (count > 0 || on) && open(name)}
        className={`tap inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 font-medium whitespace-nowrap ${compact ? "min-h-9 text-sm" : "min-h-10 text-[15px]"} ${
          on ? "border-ink bg-ink text-bg" : count ? "border-rule text-ink hover:border-ink" : "cursor-not-allowed border-dashed border-rule text-muted"
        }`}
      >
        {/* Read as "LangGraph 5 stops": the visible text, then what the number means. */}
        {name}
        {count > 0 && (
          <span className="font-mono text-[11px] opacity-70">
            {" "}
            {count}
            <span className="sr-only"> {count === 1 ? "stop" : "stops"}</span>
          </span>
        )}
      </button>
    )
  }

  return (
    <section ref={section} id="toolkit" aria-labelledby="toolkit-heading" data-split={split ? "" : undefined} className={`${PAGE} pt-14 pb-32`}>
      <div data-toolkit-head="" className="mb-6 flex flex-wrap items-end justify-between gap-3 pt-[18px]">
        <div className="min-w-0">
          <h2 id="toolkit-heading" tabIndex={-1} data-section-heading className={`text-[44px] leading-[1.05] ${headingClass}`}>
            My toolkit
          </h2>
          <p className="mt-2 max-w-[56ch] text-[15px] leading-normal text-muted">No self-ratings. The number is how many stops use it. Tap a skill to see where.</p>
        </div>
        {split && (
          <button type="button" onClick={close} className="tap inline-flex h-10 items-center gap-2 rounded-full border border-ink px-3.5 text-sm font-semibold text-ink hover:bg-card">
            <span aria-hidden="true">✕</span> Close
          </button>
        )}
      </div>

      {/* The split view: two columns that scroll by themselves from md, filling the window under the top bar and the heading. */}
      <div
        data-split-box=""
        className={split ? "md:grid md:h-[calc(100svh-var(--topbar-h)-var(--tk-head,190px)-16px)] md:min-h-[420px] md:grid-cols-[300px_minmax(0,1fr)] md:gap-10" : ""}
      >
        {split && !wide ? (
          // Phones: every skill in one row of chips that sticks under the top bar. The row scrolls
          // sideways and fades at the side with more (useEdgeFade); the bar behind it stays solid.
          <div className="sticky top-[var(--topbar-h)] z-10 -mx-4 bg-bg sm:-mx-6">
            <ul ref={fadeSkills} data-skill-scroll="" aria-label="Skills" className="chip-row flex list-none gap-2 overflow-x-auto px-4 py-2.5 sm:px-6">
              {groups
                .flatMap((g) => g.skills)
                .map((name) => (
                  <li key={name}>{chip(name, true)}</li>
                ))}
            </ul>
          </div>
        ) : (
          <div
            data-skill-scroll=""
            data-lenis-prevent={split ? "" : undefined}
            className={split ? "min-h-0 overflow-y-auto pr-2 [scrollbar-width:thin]" : "grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-x-9 gap-y-7"}
          >
            {groups.map((group) => (
              <div key={group.name} data-group={group.name} className={split ? "mb-[22px]" : ""}>
                <h3 className="border-b border-rule pb-2 font-mono text-xs font-normal tracking-[0.08em] text-muted uppercase">{group.name}</h3>
                <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
                  {group.skills.map((name) => (
                    <li key={name}>{chip(name, split)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {skill && (
          <Results
            ref={resultsBox}
            headingRef={heading}
            skill={skill}
            results={resultsOf(skill)}
            everything={everything}
            only={only}
            onEverything={setEverything}
            onOnly={setOnly}
            entering={change?.what === "opened"}
            animate={!reduced}
          />
        )}
      </div>

      {also && also.skills.length > 0 && (
        <p className="mt-7 text-[15px] text-muted">
          <span className="font-mono text-xs tracking-[0.08em] uppercase">{also.name}:</span> {also.skills.join(", ")}
        </p>
      )}
    </section>
  )
}

export default Toolkit
