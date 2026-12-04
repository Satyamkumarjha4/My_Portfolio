import type React from "react"
import type { LineKey, Segment, StopShape } from "../../../content/line"

// The drawing to the left of a row: pieces of the lanes, the curves where a branch leaves and
// rejoins the main line, and the stop marks. Pure decoration (the row's text says the same), so
// the whole column is aria-hidden.
//
// Geometry, as in the prototype: lines 4px wide (W), curves of radius --r, lane l centred at
// x(l) = --x0 + l * --gap. The variables are set on the list (LineGraph) and shrink on narrow
// screens, so every lane fits without scrolling sideways.
//
// Colour is never the only difference: work is a double line, the future is dashed, and every
// branch is named by its own row ("PROJECT · ACTIVE") and the row where it merges back.

const COLOR: Record<LineKey, string> = { main: "border-main", edu: "border-edu", work: "border-work", proj: "border-proj" }
const STYLE: Record<LineKey, string> = { main: "border-solid", edu: "border-solid", work: "border-double", proj: "border-solid" }

const lineClass = (line: LineKey, dashed = false) => `${COLOR[line]} ${dashed ? "border-dashed" : STYLE[line]}`

// How a piece draws itself in (index.css, "The line in motion"): the main line grows down with the
// scroll; a branch draws along its elbows as its row comes into view, bottom to top, the way time
// runs on the line: out of the main line at the fork, up the lane, back in at the merge.
type Draw = "main" | "up" | "up-late" | "up-first" | "fork" | "merge"
const draw = (lane: number, role: Exclude<Draw, "main">): Draw => (lane === 0 ? "main" : role)

// The stop marks: the fill hides the line behind them.
const SHAPE: Record<StopShape, string> = {
  milestone: "rounded-full border-[3px] bg-fill",
  hackathon: "rounded-[3px] border-[3px] bg-fill",
  certificate: "rounded-full bg-current",
}
const STOP_COLOR: Record<StopShape, string> = { milestone: "border-main", hackathon: "border-hack", certificate: "text-cert" }
const BRANCH_MARK: Record<Exclude<LineKey, "main">, string> = { edu: "border-edu", work: "border-work", proj: "border-proj" }

const markClass = (s: Extract<Segment, { kind: "mark" }>) => {
  const size = s.shape === "certificate" ? "size-3" : s.large ? "size-[22px]" : "size-4"
  if (s.future) return `${size} rounded-full border-[3px] border-dashed border-main bg-fill`
  // A mark on the main line where a branch starts takes the branch's colour.
  const color = s.line === "main" ? STOP_COLOR[s.shape] : BRANCH_MARK[s.line]
  return `${size} ${SHAPE[s.shape]} ${color}`
}

const Piece: React.FC<{ s: Segment }> = ({ s }) => {
  const lane = { "--l": s.lane } as React.CSSProperties
  const left = "left-[calc(var(--x0)+var(--l)*var(--gap)-2px)] border-l-4"
  switch (s.kind) {
    case "rail":
      return (
        <span
          data-seg="rail"
          data-draw={draw(s.lane, "up")}
          style={lane}
          className={`absolute ${left} ${s.from === "top" ? "top-0" : "top-1/2"} ${s.to === "bottom" ? "bottom-0" : "bottom-1/2"} ${lineClass(s.line, s.dashed)}`}
        />
      )
    case "merge":
      // The newest end of a branch: along from the main line, then a curve down into the lane.
      return (
        <>
          <span
            data-seg="merge"
            data-draw="merge"
            style={lane}
            className={`absolute top-[calc(50%-2px)] left-[var(--x0)] h-[var(--r)] w-[calc(var(--l)*var(--gap)+2px)] rounded-tr-[var(--r)] border-t-4 border-r-4 ${lineClass(s.line)}`}
          />
          <span data-draw="up-first" style={lane} className={`absolute ${left} top-[calc(50%+var(--r)-2px)] bottom-0 ${lineClass(s.line)}`} />
        </>
      )
    case "fork":
      // Where a branch starts: the lane comes down and curves into the main line.
      return (
        <>
          <span data-draw="up-late" style={lane} className={`absolute ${left} top-0 bottom-[calc(50%+var(--r)-2px)] ${lineClass(s.line)}`} />
          <span
            data-seg="fork"
            data-draw="fork"
            style={lane}
            className={`absolute top-[calc(50%-var(--r)+2px)] left-[var(--x0)] h-[var(--r)] w-[calc(var(--l)*var(--gap)+2px)] rounded-br-[var(--r)] border-r-4 border-b-4 ${lineClass(s.line)}`}
          />
        </>
      )
    case "mark":
      return (
        <span
          data-seg="mark"
          data-shape={s.future ? "future" : s.shape}
          style={lane}
          className={`absolute top-1/2 left-[calc(var(--x0)+var(--l)*var(--gap))] -translate-x-1/2 -translate-y-1/2 ${markClass(s)}`}
        />
      )
  }
}

const Rail: React.FC<{ segments: readonly Segment[] }> = ({ segments }) => (
  <div aria-hidden="true" className="relative w-[var(--rail-w)] shrink-0">
    {segments.map((s, i) => (
      <Piece key={i} s={s} />
    ))}
  </div>
)

export default Rail
