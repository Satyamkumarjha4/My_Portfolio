import type React from "react"
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { SHEET_LABEL, SHEETS, type FileDoc, type SheetId } from "../../../content/files"
import type { ReadmeCache } from "../../../content/readme/cache"
import { useSheetFlip } from "./flip"
import Readme from "./Readme"
import { Cover, Evidence, Files, Learned, ProjectBrief, ProjectStack, RecordBrief, RestrictedStack } from "./sheets"

interface Props {
  doc: FileDoc
  sheet: SheetId
  onSheet: (sheet: SheetId) => void
  // The "Next file →" link, shown on the last sheet.
  nextFile?: React.ReactNode
  readme?: ReadmeCache | null
  // Router state for links inside the file (a company's case files), so they keep the way back.
  linkState?: unknown
  // The admin's live preview: no lightbox, no video player.
  preview?: boolean
}

const Sheet: React.FC<Pick<Props, "doc" | "sheet" | "readme" | "linkState" | "preview">> = ({ doc, sheet, readme, linkState, preview }) => {
  switch (sheet) {
    case "cover":
      return <Cover doc={doc} />
    case "stack":
      if (doc.kind === "major" || doc.kind === "learning") return <ProjectStack doc={doc} />
      if (doc.kind === "restricted") return <RestrictedStack doc={doc} />
      return null
    case "brief":
      if (doc.kind === "major" || doc.kind === "learning") return <ProjectBrief doc={doc} />
      if (doc.kind === "event" || doc.kind === "record") return <RecordBrief doc={doc} />
      return null
    case "readme":
      return doc.kind === "major" ? <Readme doc={doc} cache={readme} /> : null
    case "evidence":
      return doc.kind === "major" || doc.kind === "learning" ? <Evidence doc={doc} preview={preview} /> : null
    case "files":
      return doc.kind === "company" ? <Files doc={doc} linkState={linkState} /> : null
    case "learned":
      return doc.kind === "restricted" ? <Learned doc={doc} /> : null
  }
}

const pill = "inline-flex h-11 items-center rounded-full border border-file-paper-edge px-4 text-file-ink"
// The paper's side margins: room for the punch holes and the margin line on the left. The header
// line, the sheet's content and the footer each carry them, so the content's scrollbar sits at the
// paper's right edge.
const sides = "pr-4 pl-8 min-[480px]:pr-8 min-[480px]:pl-20 sm:pr-11"

// A case file: a folder with its tab (code and title), two papers stacked behind, and the top
// sheet with punch holes, a margin line and a paper clip (docs/v3/CaseFile.dc.html). The sheets
// are tabs (WAI-ARIA tabs: arrow keys, Home and End move between them). The folder follows the
// theme; the paper stays light.
//
// It fills its parent's height when the parent has one (the case-file page: the window under the
// top bar): the folder tab, the sheet tabs, the "FILE NO. / SHEET n OF m" line and the previous/next
// footer stay put and only the sheet's content scrolls. Where the parent's height is open (a phone
// held sideways, the admin preview) everything flows and the page scrolls instead.
// Changing sheets turns the page (flip.ts).
const CaseFile: React.FC<Props> = ({ doc, sheet, onSheet, nextFile, readme, linkState, preview }) => {
  const sheets = SHEETS[doc.kind]
  const index = Math.max(0, sheets.indexOf(sheet))
  const id = useId()
  const tabId = (s: SheetId) => `${id}-tab-${s}`
  const panelId = `${id}-panel`
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const folder = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const flipHost = useRef<HTMLDivElement>(null)
  // Set when the change came from the buttons under the sheet: focus goes to the new sheet's heading.
  const fromFoot = useRef(false)

  // A new sheet starts at its top. (Before the flip copies it, so the turning page shows its top too.)
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [index])
  useSheetFlip(index, paper, flipHost)

  // The sheet tabs scroll sideways when they do not fit (phones): a fade marks each edge with more
  // tabs past it, and the open sheet's tab is always scrolled into view.
  const strip = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ before: false, after: false })
  const measure = useCallback(() => {
    const el = strip.current
    if (!el) return
    const before = el.scrollLeft > 1
    const after = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setMore((m) => (m.before === before && m.after === after ? m : { before, after }))
  }, [])
  useLayoutEffect(() => {
    const el = strip.current
    const tab = tabs.current[index]
    if (!el || !tab) return
    const pad = 32 // clear of the fade
    if (tab.offsetLeft < el.scrollLeft + pad) el.scrollLeft = tab.offsetLeft - pad
    else if (tab.offsetLeft + tab.offsetWidth > el.scrollLeft + el.clientWidth - pad) el.scrollLeft = tab.offsetLeft + tab.offsetWidth - el.clientWidth + pad
    measure()
  }, [index, measure])
  useEffect(() => {
    const el = strip.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [measure])
  const fade = `linear-gradient(to right, ${more.before ? "transparent, #000 32px" : "#000, #000"}, ${more.after ? "#000 calc(100% - 32px), transparent" : "#000"})`

  useEffect(() => {
    if (!fromFoot.current) return
    fromFoot.current = false
    // Where the page scrolls (short windows), bring the sheet's top back into view.
    const top = folder.current?.getBoundingClientRect().top ?? 0
    if (top < 0) folder.current?.scrollIntoView({ block: "start" })
    paper.current?.querySelector<HTMLElement>("[data-sheet-heading]")?.focus({ preventScroll: true })
  }, [index])

  const select = (i: number, focus: boolean) => {
    const s = sheets[(i + sheets.length) % sheets.length]
    onSheet(s)
    if (focus) tabs.current[sheets.indexOf(s)]?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const to: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: sheets.length - 1 }
    if (!(e.key in to)) return
    e.preventDefault()
    select(to[e.key], true)
  }

  const step = (by: -1 | 1) => {
    fromFoot.current = true
    onSheet(sheets[index + by])
  }

  const last = index === sheets.length - 1

  return (
    <div ref={folder} className="relative flex min-h-0 flex-1 scroll-mt-4 flex-col">
      <div className="inline-flex max-w-full min-h-11 shrink-0 items-center self-start rounded-t-xl border border-b-0 border-file-folder-edge bg-file-folder px-4 py-2.5 sm:px-[22px]">
        <h1 className="m-0 font-mono text-[13px] font-medium tracking-[0.08em] text-ink uppercase">
          {doc.code} · {doc.title}
        </h1>
      </div>
      {/* overflow-clip: the tilted papers behind would swing past the folder's sides, and a turning
          page past its top. */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-clip rounded-tr-xl rounded-b-xl border border-file-folder-edge bg-file-folder p-2.5 pt-4 min-[480px]:p-5 sm:p-7 sm:pb-[34px]">
        <div aria-hidden="true" className="absolute top-5 right-4 bottom-4 left-10 hidden rotate-[1.2deg] rounded-[3px] border border-file-paper-edge bg-file-paper-back min-[480px]:block" />
        <div aria-hidden="true" className="absolute top-6 right-[22px] bottom-[22px] left-[34px] hidden -rotate-[0.8deg] rounded-[3px] border border-file-paper-edge bg-file-paper-back min-[480px]:block" />

        <div
          ref={strip}
          role="tablist"
          aria-label="Sheets"
          data-paper=""
          data-more-before={more.before || undefined}
          data-more-after={more.after || undefined}
          onKeyDown={onKeyDown}
          onScroll={measure}
          style={more.before || more.after ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
          className="relative z-[1] -mb-px flex shrink-0 gap-1.5 overflow-x-auto overflow-y-hidden [scrollbar-width:thin] min-[480px]:pl-14"
        >
          {sheets.map((s, i) => {
            const on = i === index
            return (
              <button
                key={s}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                id={tabId(s)}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={on ? panelId : undefined}
                tabIndex={on ? 0 : -1}
                onClick={() => select(i, false)}
                className={`h-[38px] shrink-0 rounded-t-lg border border-b-0 border-file-paper-edge px-4 text-sm whitespace-nowrap text-file-ink focus-visible:outline-offset-[-4px] ${
                  on ? "relative z-[2] bg-file-paper font-bold" : "bg-file-tab-off font-medium hover:bg-file-paper-back"
                }`}
              >
                <span className="font-mono text-[11px] opacity-75">{String(i + 1).padStart(2, "0")}</span> {SHEET_LABEL[s]}
              </button>
            )
          })}
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={paper}
            data-paper=""
            className="relative flex min-h-0 flex-1 flex-col rounded-tr-[3px] rounded-b-[3px] border border-file-paper-edge bg-file-paper text-file-ink"
          >
            {/* Punch holes and the margin line: drawing only, part of every sheet. */}
            {["top-[90px]", "top-1/2", "bottom-[90px]"].map((at) => (
              <span key={at} aria-hidden="true" className={`absolute left-[26px] hidden size-[18px] rounded-full border border-file-paper-edge bg-file-folder min-[480px]:block ${at}`} />
            ))}
            <span aria-hidden="true" className="absolute inset-y-0 left-5 border-l border-file-margin min-[480px]:left-[62px]" />

            <p className={`${sides} mb-0 flex shrink-0 flex-wrap justify-between gap-3 pt-5 pb-4 font-mono text-xs text-file-muted sm:pt-9 sm:pb-6`}>
              {/* The folder tab shows the code too; phones drop the words so the line fits on one row. */}
              <span>
                <span className="max-[479px]:hidden">FILE NO. </span>
                {doc.code}
              </span>
              <span>
                SHEET {index + 1} OF {sheets.length} · {SHEET_LABEL[sheets[index]].toUpperCase()}
              </span>
            </p>

            {/* The only part that scrolls. Focusable, so the keyboard can scroll it too. */}
            <div
              ref={scroller}
              data-sheet-scroll=""
              data-lenis-prevent=""
              role="region"
              aria-label="Sheet content"
              tabIndex={0}
              className={`${sides} relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 [-webkit-overflow-scrolling:touch] focus-visible:outline-offset-[-4px]`}
            >
              <div id={panelId} role="tabpanel" aria-labelledby={tabId(sheets[index])}>
                {/* The cover's title is its h2; the other sheets name themselves here, so the outline runs h1 → h2 → h3. */}
                {sheets[index] !== "cover" && (
                  <h2 data-sheet-heading="" tabIndex={-1} className="sr-only">
                    {SHEET_LABEL[sheets[index]]}
                  </h2>
                )}
                <Sheet doc={doc} sheet={sheets[index]} readme={readme} linkState={linkState} preview={preview} />
              </div>
            </div>

            <nav aria-label="Previous and next sheet" className={`${sides} shrink-0 pb-4 sm:pb-7`}>
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-dashed border-file-paper-edge pt-3.5 sm:pt-[18px]">
                <button type="button" aria-label="Previous sheet" onClick={() => step(-1)} disabled={index === 0} className={`${pill} disabled:opacity-40`}>
                  {/* "sheet" is hidden on small phones, so both buttons fit on one row. */}
                  ← Previous<span className="max-[479px]:hidden">&nbsp;sheet</span>
                </button>
                {/* The header line already says which sheet; small phones drop this so the footer is one row. */}
                <span className="font-mono text-xs text-file-muted max-[479px]:hidden">— {index + 1} —</span>
                {last && nextFile ? (
                  nextFile
                ) : (
                  <button type="button" aria-label="Next sheet" onClick={() => step(1)} disabled={last} className={`${pill} disabled:opacity-40`}>
                    Next<span className="max-[479px]:hidden">&nbsp;sheet</span> →
                  </button>
                )}
              </div>
            </nav>
          </div>

          {/* The page flip's copies turn here, over the sheet (flip.ts). */}
          <div ref={flipHost} aria-hidden="true" data-flip-host="" className="pointer-events-none absolute inset-0 z-[2]" />

          {/* The paper clip holds the sheets: it stays on top while a page turns. */}
          <span aria-hidden="true" className="absolute -top-[30px] right-14 z-[3] hidden h-16 w-5 rotate-[8deg] rounded-[10px] border-[3px] border-file-clip min-[480px]:block" />
          <span aria-hidden="true" className="absolute -top-5 right-[61px] z-[3] hidden h-[44px] w-2.5 rotate-[8deg] rounded-md border-[3px] border-file-clip min-[480px]:block" />
        </div>
      </div>
    </div>
  )
}

export default CaseFile
