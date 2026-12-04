import type React from "react"
import { useEffect, useRef } from "react"
import { Link, useLocation } from "react-router-dom"
import type { Card, Line, Row } from "../../../content/line"
import { entryPath, lineRowId } from "../../../content/routes"
import type { FromLine } from "../casefile/back"
import Rail from "./Rail"

// The arrow at the end of a card. Drawn, so it can sit optically centred and slide on hover.
const Arrow: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    className="size-[18px] shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-[3px] group-focus-visible:translate-x-[3px]"
  >
    <path d="M2 8h11M9 4l4 4-4 4" />
  </svg>
)

// The card passes the line's query to the page it opens, so that page's "Back to the line" link
// can return to the same filters.
const RowCard: React.FC<{ card: Card; search: string }> = ({ card, search }) => (
  <Link
    to={entryPath(card)}
    state={{ lineSearch: search } satisfies FromLine}
    className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl border border-transparent px-2.5 py-2.5 text-ink no-underline hover:border-[rgb(127_127_127/0.4)] hover:bg-card focus-visible:bg-card sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-4 sm:px-4 sm:py-3"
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
        <p className="font-mono text-xs text-muted">
          {row.title} · merged back · {row.month}
        </p>
      )
    default:
      return <RowCard card={row.card} search={search} />
  }
}

const minHeight = (row: Row) =>
  row.type === "year" ? "min-h-[72px]" : row.type === "merge" ? "min-h-9" : row.card.major ? "min-h-[88px]" : "min-h-[72px]"

// The rows of the line, newest first: an ordered list whose entries are real links. The rail
// column on the left is decoration.
const LineGraph: React.FC<{ line: Line }> = ({ line }) => {
  const list = useRef<HTMLOListElement>(null)
  const { search, hash } = useLocation()

  // Back from a case file (/#line-project-socra): App's ScrollToTop scrolls to the row; keyboard
  // focus goes to its link, so the reader carries on from where they left.
  useEffect(() => {
    if (!hash.startsWith("#line-")) return
    document.getElementById(decodeURIComponent(hash.slice(1)))?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true })
  }, [hash])

  // Branches draw themselves in as their rows scroll into view: a row gets data-drawn once seen,
  // and CSS (index.css) clips its branch pieces until then. Only clip-path changes, so nothing
  // moves. Off for people who ask for less motion, and where there is no IntersectionObserver.
  useEffect(() => {
    const ol = list.current
    if (!ol || typeof IntersectionObserver === "undefined") return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          ;(entry.target as HTMLElement).dataset.drawn = ""
          observer.unobserve(entry.target)
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    )
    for (const li of ol.children) if (!(li as HTMLElement).hasAttribute("data-drawn")) observer.observe(li)
    ol.dataset.draw = ""
    return () => observer.disconnect()
  }, [line])

  return (
    <ol
      ref={list}
      aria-label="The line, newest first"
      style={{ "--lanes": line.lanes } as React.CSSProperties}
      // Lane geometry (see Rail): tighter below sm so six or more lanes fit on a 360px screen.
      className="m-0 list-none p-0 [--gap:12px] [--r:8px] [--rail-w:calc(var(--x0)+(var(--lanes)-1)*var(--gap)+10px)] [--x0:12px] sm:[--gap:20px] sm:[--r:12px] sm:[--rail-w:calc(var(--x0)+(var(--lanes)-1)*var(--gap)+14px)] sm:[--x0:18px]"
    >
      {line.rows.map((row) => (
        <li
          key={rowKey(row)}
          id={row.type === "stop" || row.type === "branch" ? lineRowId(row.card) : undefined}
          data-row={row.type}
          className={`flex items-stretch ${minHeight(row)}`}
        >
          <Rail segments={row.segments} />
          <div className="flex min-w-0 flex-1 items-center py-1 pl-1 sm:pl-2">
            <RowBody row={row} search={search} />
          </div>
        </li>
      ))}
    </ol>
  )
}

export default LineGraph
