import type React from "react"
import { useEffect, useRef } from "react"
import { useLocation } from "react-router-dom"
import { FileDown } from "lucide-react"
import { NAV_IDS, NAV_SECTIONS, PAGE_END_ID } from "../../config/sections"
import { site } from "../../config/site"
import { useScrollSpy } from "../hooks/useScrollSpy"
import SectionLink from "./SectionLink"

// The header is fixed and always visible, so the space it covers is constant: --header-h
// (index.css) is also what scroll-padding and every section's scroll margin use.
// Pixels at the top of the viewport that the scroll-spy ignores: the header (64 at most), the
// 8 px of scroll-padding, and a little more so the tail of the section above a jump target
// does not count as being read.
const SPY_OFFSET = 96

const Navbar: React.FC = () => {
  const { pathname } = useLocation()
  const onHome = pathname === "/"
  // Only the home page has the sections to watch. Reaching the end of the page selects Contact.
  const active = useScrollSpy(onHome ? NAV_IDS : [], {
    offset: SPY_OFFSET,
    endId: onHome ? PAGE_END_ID : undefined,
    endActive: "contact",
  })
  const listRef = useRef<HTMLUListElement>(null)

  // On a phone the tabs scroll sideways: keep the current one in view (without moving the page).
  useEffect(() => {
    const list = listRef.current
    const tab = list?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!list || !tab) return
    list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2
  }, [active])

  const tab = "relative block whitespace-nowrap rounded-full px-3 py-1.5 text-sm md:px-4 md:text-base"

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>
      <header className="fixed inset-x-0 top-0 z-40 h-[var(--header-h)] border-b border-gray-800 bg-gray-900/90 backdrop-blur">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-2 px-3 md:gap-4 md:px-6">
          <SectionLink id="top" aria-label="Home" className="shrink-0 rounded-full">
            <img src="/S.png" alt="Satyam Kumar Jha logo" width={40} height={40} className="h-9 w-9 rounded-full md:h-10 md:w-10" />
          </SectionLink>

          <nav aria-label="Sections" className="min-w-0 flex-1">
            <ul
              ref={listRef}
              className="flex snap-x items-center gap-1 overflow-x-auto md:justify-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {NAV_SECTIONS.map((s) => {
                const current = active === s.id
                // On a project page "Projects" is where you came from.
                const context = !onHome && s.id === "projects"
                return (
                  <li key={s.id} className="snap-start">
                    <SectionLink
                      id={s.id}
                      aria-current={current ? "location" : undefined}
                      className={`${tab} ${
                        current || context ? "bg-gray-800 font-medium text-white" : "text-gray-300 hover:bg-gray-800/60 hover:text-white"
                      }`}
                    >
                      {s.label}
                      {(current || context) && (
                        <span aria-hidden="true" className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-indigo-400" />
                      )}
                    </SectionLink>
                  </li>
                )
              })}
            </ul>
          </nav>

          <a
            href={site.resumeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 items-center gap-2 rounded-full bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-600 md:inline-flex"
          >
            Resume
            <FileDown className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </header>
    </>
  )
}

export default Navbar
