import type React from "react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import type { Card, Line, Row } from "../../../content/line"
import { currentAnchor, entryPath, lineRowId } from "../../../content/routes"
import type { FromLine } from "../casefile/back"
import { useMediaQuery } from "../../hooks/useMediaQuery"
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

// The card passes the line's query to the page it opens, so that page's "Back to my journey" link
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

// A row that a filter just removed: drawn for a moment where it was, fading out (see below).
interface Leaving {
  row: Row
  // Its place before the change, from the top of the list then.
  top: number
  height: number
}

// Rows arriving together in view enter one after another, 40ms apart, at most this many steps.
const STAGGER_STEPS = 6
const MOVE = { duration: 200, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }

const canAnimate = () => typeof Element !== "undefined" && typeof Element.prototype.animate === "function"

// The rows of the line, newest first: an ordered list whose entries are real links. The rail
// column on the left is decoration.
//
// Motion (none at all for people who ask for less):
//   - as a row comes into view it is marked data-seen and its stop, card and branch draw in (CSS:
//     index.css, "The line in motion"); the main line follows the scroll;
//   - when a filter or Highlights/Everything changes the rows, the rows that stay slide from where
//     they were to where they are (FLIP), the rows that go fade out where they were, and the new ones
//     come in as rows do on scroll. Transforms and opacity only: the page does not scroll.
const LineGraph: React.FC<{ line: Line }> = ({ line }) => {
  const list = useRef<HTMLOListElement>(null)
  const { search, hash } = useLocation()
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)")
  const motion = !reduced && typeof IntersectionObserver !== "undefined"

  // FLIP, first half. When the rows change, this render still has the old ones on screen: note where
  // each was, and keep the rows that are going so they can fade out in place. (Setting state while
  // rendering is React's pattern for state derived from a prop change; the DOM is only read.)
  const [shown, setShown] = useState(line)
  const [leaving, setLeaving] = useState<Leaving[]>([])
  // Before a change: where the list was on screen, and where each row was (screen y).
  const before = useRef<{ top: number; rows: Map<string, number> } | null>(null)
  if (shown !== line) {
    setShown(line)
    const ol = list.current
    if (motion && canAnimate() && ol) {
      const top = ol.getBoundingClientRect().top
      const places = new Map<string, { top: number; height: number }>()
      for (const li of ol.querySelectorAll<HTMLElement>(":scope > li:not([data-leaving])")) {
        const r = li.getBoundingClientRect()
        places.set(li.dataset.key ?? "", { top: r.top - top, height: r.height })
      }
      before.current = { top, rows: new Map([...places].map(([k, p]) => [k, p.top + top])) }
      const staying = new Set(line.rows.map(rowKey))
      setLeaving(shown.rows.filter((r) => !staying.has(rowKey(r)) && places.has(rowKey(r))).map((row) => ({ row, ...places.get(rowKey(row))! })))
    } else if (leaving.length) setLeaving([])
  }

  // FLIP, second half: the new rows are in place but not yet painted.
  useLayoutEffect(() => {
    const ol = list.current
    const old = before.current
    before.current = null
    if (!ol || !old) return
    // The list itself may have moved (the "nothing matches" note above it comes and goes).
    const moved = old.top - ol.getBoundingClientRect().top
    const fades: Promise<unknown>[] = []
    for (const li of ol.querySelectorAll<HTMLElement>(":scope > li")) {
      if (li.hasAttribute("data-leaving")) {
        // Exactly where it was on screen.
        li.style.top = `${Number(li.dataset.top) + moved}px`
        fades.push(li.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }], { ...MOVE, fill: "forwards" }).finished.catch(() => undefined))
        continue
      }
      const from = old.rows.get(li.dataset.key ?? "")
      if (from === undefined) continue
      const dy = from - li.getBoundingClientRect().top
      if (Math.abs(dy) >= 1) li.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], MOVE)
    }
    if (fades.length) {
      const these = leaving
      Promise.all(fades).then(() => setLeaving((now) => (now === these ? [] : now)))
    }
  }, [line, leaving])

  // Back from a case file (/#journey-project-socra): App's ScrollToTop scrolls to the row; keyboard
  // focus goes to its link, so the reader carries on from where they left.
  useEffect(() => {
    const id = currentAnchor(decodeURIComponent(hash.slice(1)))
    if (!id.startsWith("journey-")) return
    document.getElementById(id)?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true })
  }, [hash])

  // Rows come in as they scroll into view: data-seen, with a small stagger when several arrive at once.
  useEffect(() => {
    const ol = list.current
    if (!ol || !motion) return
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
      { rootMargin: "0px 0px -8% 0px" },
    )
    for (const li of ol.querySelectorAll<HTMLElement>(":scope > li:not([data-seen])")) observer.observe(li)
    return () => observer.disconnect()
  }, [line, motion])

  return (
    <ol
      ref={list}
      aria-label="My journey, newest first"
      data-motion={motion ? "" : undefined}
      style={{ "--lanes": line.lanes } as React.CSSProperties}
      // Lane geometry (see Rail): tighter below sm so six or more lanes fit on a 360px screen.
      className="relative m-0 list-none p-0 [--gap:12px] [--r:8px] [--rail-w:calc(var(--x0)+(var(--lanes)-1)*var(--gap)+10px)] [--x0:12px] sm:[--gap:20px] sm:[--r:12px] sm:[--rail-w:calc(var(--x0)+(var(--lanes)-1)*var(--gap)+14px)] sm:[--x0:18px]"
    >
      {line.rows.map((row) => (
        <li
          key={rowKey(row)}
          id={row.type === "stop" || row.type === "branch" ? lineRowId(row.card) : undefined}
          data-key={rowKey(row)}
          data-row={row.type}
          className={`flex items-stretch ${minHeight(row)}`}
        >
          <Rail segments={row.segments} />
          <div data-body="" className="flex min-w-0 flex-1 items-center py-1 pl-1 sm:pl-2">
            <RowBody row={row} search={search} />
          </div>
        </li>
      ))}
      {/* Rows a filter just removed, fading out where they were. Not part of the list for anyone else. */}
      {leaving.map(({ row, top, height }) => (
        <li
          key={`leaving-${rowKey(row)}`}
          aria-hidden="true"
          inert
          data-leaving=""
          data-seen=""
          data-top={top}
          style={{ position: "absolute", left: 0, right: 0, top, height }}
          className="pointer-events-none flex items-stretch"
        >
          <Rail segments={row.segments} />
          <div data-body="" className="flex min-w-0 flex-1 items-center py-1 pl-1 sm:pl-2">
            <RowBody row={row} search={search} />
          </div>
        </li>
      ))}
    </ol>
  )
}

export default LineGraph
