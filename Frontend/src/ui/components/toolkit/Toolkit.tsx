import type React from "react"
import { useMemo } from "react"
import { sameSkill, skillUsage } from "../../../content/line"
import { useMediaQuery } from "../../hooks/useMediaQuery"
import { LINE_CONTENT, TOOLKIT } from "../line/data"
import { useLineQuery } from "../line/query"
import { PAGE } from "../shell/page"

const headingClass = "font-extrabold tracking-[-0.015em] [font-stretch:118%] focus:outline-none"

// The group listed as plain text: skills that are on no stop of the line.
const ALSO = "also familiar"

// "My toolkit": the skills, grouped as in the content, each with the number of entries of the line
// that use it (no self-ratings). Tapping a skill filters "My journey" by it (the URL's &skill=),
// brings the journey into view at the top of its list, and the journey announces how many entries
// are left. Tapping it again clears the filter.
const Toolkit: React.FC = () => {
  const [query, update] = useLineQuery()
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")
  const uses = useMemo(() => skillUsage(LINE_CONTENT), [])
  const groups = TOOLKIT.filter((g) => g.name.toLowerCase() !== ALSO)
  const also = TOOLKIT.find((g) => g.name.toLowerCase() === ALSO)

  const pick = (skill: string, on: boolean) => {
    // A skill on its own: the category chips go back to All, so the count is the toolkit's number.
    update({ skill: on ? null : skill, show: [] })
    if (on) return
    document.getElementById("journey")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" })
  }

  return (
    <section id="toolkit" aria-labelledby="toolkit-heading" className={`${PAGE} pt-14 pb-16`}>
      <h2 id="toolkit-heading" tabIndex={-1} data-section-heading className={`border-t-2 border-ink pt-[18px] text-[44px] leading-none ${headingClass}`}>
        My toolkit
      </h2>
      <p className="mt-2.5 max-w-[60ch] text-[15px] leading-normal text-muted">
        No self-ratings. The number is how many stops on the line use it. Tap a skill to see them.
      </p>

      <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-x-9 gap-y-7">
        {groups.map((group) => (
          <div key={group.name}>
            <h3 className="border-b border-rule pb-2 font-mono text-xs font-normal tracking-[0.08em] text-muted uppercase">{group.name}</h3>
            <ul className="mt-3.5 flex list-none flex-wrap gap-2 p-0">
              {group.skills.map((skill) => {
                const count = uses(skill)
                const on = query.skill !== null && sameSkill(query.skill, skill)
                return (
                  <li key={skill}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-disabled={count === 0 && !on ? true : undefined}
                      onClick={() => (count > 0 || on) && pick(skill, on)}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-[15px] font-medium ${
                        on
                          ? "border-ink bg-ink text-bg"
                          : count
                            ? "border-rule text-ink hover:border-ink"
                            : "cursor-default border-dashed border-rule text-muted"
                      }`}
                    >
                      {/* Read as "LangGraph 3 entries": the visible text, then what the number means. */}
                      {skill}
                      {count > 0 && (
                        <span className="font-mono text-[11px] opacity-70">
                          {" "}
                          {count}
                          <span className="sr-only"> {count === 1 ? "entry" : "entries"}</span>
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {also && also.skills.length > 0 && (
        <p className="mt-9 text-[15px] text-muted">
          <span className="font-mono text-xs tracking-[0.08em] uppercase">{also.name}:</span> {also.skills.join(", ")}
        </p>
      )}
    </section>
  )
}

export default Toolkit
