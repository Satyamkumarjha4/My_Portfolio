import type React from "react"
import { useEffect, useId, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { site } from "../../../config/site"
import { NAV_SECTIONS } from "../../../config/sections"
import SectionLink from "../SectionLink"
import ThemeToggle from "./ThemeToggle"
import { initials } from "../../utils/names"
import { PAGE } from "./page"

// The ↗ of an external link. Drawn, because Archivo has no ↗ glyph.
const OutArrow: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 12 12" className="ml-1 inline size-[0.7em] align-baseline" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M3 9 9 3M4 3h5v5" />
  </svg>
)

const linkClass = "inline-flex min-h-11 items-center rounded-sm px-3 text-[15px] text-ink no-underline hover:underline hover:underline-offset-4"

const NavLinks: React.FC<{ onNavigate?: () => void; className: string; itemClass?: string }> = ({ onNavigate, className, itemClass = "" }) => (
  <ul className={className}>
    {NAV_SECTIONS.map((s) => (
      <li key={s.id}>
        <SectionLink id={s.id} onClick={onNavigate} className={`${linkClass} ${itemClass}`}>
          {s.label}
        </SectionLink>
      </li>
    ))}
    <li>
      <a href={site.resumeUrl} target="_blank" rel="noreferrer" onClick={onNavigate} className={`${linkClass} ${itemClass}`}>
        Résumé
        <OutArrow />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </li>
  </ul>
)

// The slim bar at the top of every page: the name mark, the section links, the résumé and the
// theme toggle. Below the md breakpoint the links fold into a small menu.
const TopBar: React.FC = () => {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { pathname, hash } = useLocation()

  // A navigation closes the menu.
  useEffect(() => setOpen(false), [pathname, hash])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      setOpen(false)
      buttonRef.current?.focus()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const close = () => setOpen(false)

  return (
    <header className="border-b border-rule">
      <div className={`${PAGE} flex items-center justify-between gap-3 py-2.5 md:py-4`}>
        <SectionLink id="top" className="inline-flex min-h-11 items-center gap-2.5 rounded-sm text-ink no-underline">
          <span
            aria-hidden="true"
            className="inline-flex h-7 items-center rounded-full border-2 border-ink px-[9px] font-mono text-[13px] font-medium"
          >
            {initials(site.name)}
          </span>
          {/* Narrow phones have room for the initials only; the name is still the link's name. */}
          <span className="sr-only text-[15px] font-bold min-[370px]:not-sr-only sm:text-[17px] sm:[font-stretch:118%]">{site.name}</span>
        </SectionLink>

        <div className="flex items-center gap-1 md:gap-2">
          {/* One "Main" nav is shown at a time: this one from md up, the menu below it. */}
          <nav aria-label="Main" className="hidden md:block">
            <NavLinks className="flex items-center" />
          </nav>
          <ThemeToggle />
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-rule px-3.5 text-sm text-ink hover:border-ink md:hidden"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {/* The small-screen menu. Hidden (not just invisible) when closed, so it is out of the tab order. */}
      <nav id={menuId} aria-label="Main" hidden={!open} className="border-t border-rule md:hidden">
        {/* The links' own padding lines their text up with the page edge. */}
        <NavLinks onNavigate={close} className={`${PAGE} flex flex-col py-2`} itemClass="-mx-3 w-[calc(100%+1.5rem)]" />
      </nav>
    </header>
  )
}

export default TopBar
