import type React from "react"
import { useEffect, useLayoutEffect, useRef } from "react"
import { Link, useLocation } from "react-router-dom"
import type { Card, Line, Row } from "../../../content/line"
import { currentAnchor, entryPath, lineRowId } from "../../../content/routes"
import type { FromLine } from "../casefile/back"
import { useMediaQuery } from "../../hooks/useMediaQuery"
import Rail from "./Rail"

// The arrow at the end of a card. Drawn, so it can sit optically centred and slide on hover.
export const Arrow: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    className="size-[18px] shrink-0 text-muted transition-[translate] duration-180 ease-[ease] motion-safe:group-hover:translate-x-[5px] motion-safe:group-focus-visible:translate-x-[5px]"
  >
    <path d="M2 8h11M9 4l4 4-4 4" />
  </svg>
)

const LIFT = [
  "hover:border-rule hover:bg-card hover:shadow-[inset_3px_0_0_var(--proj),0_6px_18px_rgb(0_0_0/0.06)] motion-safe:hover:translate-x-1.5",
  "focus-visible:border-rule focus-visible:bg-card focus-visible:shadow-[inset_3px_0_0_var(--proj),0_6px_18px_rgb(0_0_0/0.06)] motion-safe:focus-visible:translate-x-1.5",
].join(" ")

// The card passes the line's query to the page it opens, so that page's "Back to my journey" link
// can return to the same filters.
const RowCard: React.FC<{ card: Card; search: string }> = ({ card, search }) => (
  <Link
    to={entryPath(card)}
    state={{ lineSearch: search } satisfies FromLine}
    data-card=""
    // Hover and keyboard focus: the card lifts onto its own background with an accent bar on the
    // left, and slides right a little (only that part is left out for people who ask for less motion).
    className={`group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl border border-transparent px-2.5 py-2.5 text-ink no-underline transition-[background-color,border-color,box-shadow,translate] duration-180 ease-[ease] sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:px-4 sm:py-3 ${LIFT}`}
  >
    <span className="min-w-0">
      <span className="mb-1 block font-mono text-[11px] tracking-[0.06em] text-muted">{card.tag}</span>
      <span className={`block leading-[1.2] font-bold [font-stretch:106%] ${card.major ? "text-[19px]" : "text-base"}`}>{card.title}</span>
      {card.subtitle && <span className="mt-1 block max-w-[62ch] text-sm leading-[1.45] text-muted">{card.subtitle}</span>}
    </span>
    {/* Under the text on phones, to the right of it from sm up. */}
    <span className="col-start-1 row-start-2 mt-1.5 font-mono text-xs text-muted sm:col-start-2 sm:row-start-1 sm:mt-0 sm:text-right">{card.when}</span>
    <span className="col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1">
      <Arrow />
    </span>
  </Link>
)

const rowKey = (row: Row) =>
  row.type === "year" ? `year-${row.year}` : row.type === "merge" ? `merge-${row.source}-${row.ref}` : `${row.type}-${row.card.source}-${row.card.ref}`

const RowBody: React.FC<{ row: Row; search: string }> = ({ row, search }) => {
  switch (row.type) {
    case "year":
      return <h3 className="pt-[18px] pb-1.5 text-[32px] leading-none font-extrabold tracking-[-0.02em] text-muted [font-stretch:125%] sm:text-[40px]">{row.year}</h3>
    case "merge":
      return (
        // Quieter than a card: 70% opacity, in ink so the text stays above 4.5:1.
        <p className="font-mono text-xs text-ink opacity-70">
          {row.title} · merged back · {row.month}
        </p>
      )
    default:
      return <RowCard card={row.card} search={search} />
  }
}

const minHeight = (row: Row) =>
  row.type === "year" ? "min-h-[72px]" : row.type === "merge" ? "min-h-9" : row.card.major ? "min-h-[88px]" : "min-h-[72px]"

// Rows arriving together in view enter one after another, 40ms apart, at most this many steps.
const STAGGER_STEPS = 14
// Where a row lands under the fade at the top of the scrolling timeline.
const ROW_OFFSET = 48

// The rows of the line, newest first: an ordered list whose entries are real links. The rail
// column on the left is decoration.
//
// `root` is the element the timeline scrolls in (LineSection, when pinned), or null when the page
// itself scrolls.
//
// Motion (none at all for people who ask for less): as a row comes into view it is marked
// data-seen, and its card fades up while its stop and branch draw in (CSS: index.css, "The line in
// motion"); the main line follows the scroll. A new line (a filter, Highlights/Everything) comes
// in the same way. Transforms and opacity only, and nothing is hidden from find-in-page.
const LineGraph: React.FC<{ line: Line; root: HTMLElement | null }> = ({ line, root }) => {
  const list = useRef<HTMLOListElement>(null)
  const { search, hash } = useLocation()
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")
  const motion = !reduced && typeof IntersectionObserver !== "undefined"

  // Back from a case file (/#journey-project-socra): App's ScrollToTop scrolled the row to the top
  // of the window. When the timeline scrolls by itself, the section goes to the top instead, with
  // the row at the top of the timeline. Keyboard focus goes to the row's link, so the reader carries
  // on from where they left.
  useEffect(() => {
    const id = currentAnchor(decodeURIComponent(hash.slice(1)))
    if (!id.startsWith("journey-")) return
    const li = document.getElementById(id)
    if (!li) return
    if (root) {
      document.getElementById("journey")?.scrollIntoView({ block: "start" })
      root.scrollTop += li.getBoundingClientRect().top - root.getBoundingClientRect().top - ROW_OFFSET
    }
    li.querySelector<HTMLElement>("a")?.focus({ preventScroll: true })
  }, [hash, root])

  // Rows come in as they scroll into view (of the timeline, or of the window): data-seen, with a
  // small stagger when several arrive at once. A new line starts over, before it is painted.
  const drawn = useRef<Line | null>(null)
  useLayoutEffect(() => {
    const ol = list.current
    if (!ol || !motion) return
    const rows = [...ol.querySelectorAll<HTMLElement>(":scope > li")]
    if (drawn.current !== line) {
      drawn.current = line
      for (const li of rows) delete li.dataset.seen
    }
    const observer = new IntersectionObserver(
      (entries) => {
        let step = 0
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const li = entry.target as HTMLElement
          li.style.setProperty("--stagger", `${Math.min(step++, STAGGER_STEPS) * 40}ms`)
          li.dataset.seen = ""
          observer.unobserve(li)
        }
      },
      { root, rootMargin: "0px 0px -8% 0px" },
    )
    for (const li of rows) if (!("seen" in li.dataset)) observer.observe(li)
    return () => observer.disconnect()
  }, [line, motion, root])

  return (
    <ol
      ref={list}
      aria-label="My journey, newest first"
      data-motion={motion ? "" : undefined}
      style={{ "--lanes": line.lanes } as React.CSSProperties}
      // Lane geometry (see Rail): lanes --gap apart with elbows of radius --r: 28/14 on desktops,
      // 22/12 on tablets, and 14/9 on phones, where six or more lanes still fit on a 360px screen.
      // The rail column ends at the outer edge of the last lane; the cards start 48px (phones: 20px)
      // to its right.
      className="relative m-0 list-none p-0 [--gap:14px] [--r:9px] [--rail-w:calc(var(--x0)+(var(--lanes)-1)*var(--gap)+2px)] [--x0:12px] sm:[--gap:22px] sm:[--r:12px] sm:[--x0:18px] lg:[--gap:28px] lg:[--r:14px]"
    >
      {line.rows.map((row) => (
        <li
          key={rowKey(row)}
          id={row.type === "stop" || row.type === "branch" ? lineRowId(row.card) : undefined}
          data-key={rowKey(row)}
          data-row={row.type}
          // Room for the sticky bar above a row a link jumps to (the timeline's own fade when pinned).
          className={`flex scroll-mt-32 items-stretch pin:scroll-mt-12 ${minHeight(row)}`}
        >
          <Rail segments={row.segments} />
          <div data-body="" className="flex min-w-0 flex-1 items-center py-1 pl-5 sm:pl-12">
            <RowBody row={row} search={search} />
          </div>
        </li>
      ))}
    </ol>
  )
}

export default LineGraph
