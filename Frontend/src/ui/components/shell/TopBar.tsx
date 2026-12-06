import type React from "react"
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useLocation } from "react-router-dom"
import { site } from "../../../config/site"
import { NAV_SECTIONS } from "../../../config/sections"
import SectionLink from "../SectionLink"
import ThemeToggle from "./ThemeToggle"
import Logo from "./Logo"
import OutArrow from "./OutArrow"
import { PAGE } from "./page"
import { lockScroll, unlockScroll } from "../../utils/smoothScroll"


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

// Class sets for where the section links fold into the menu. Static strings, so Tailwind sees them.
const FOLD = {
  // The home page: the links fit from md.
  md: { inline: "hidden md:block", menu: "md:hidden", name: "sr-only min-[370px]:not-sr-only" },
  // A case file has its back links in the bar too: the links wait for lg, the name for xl.
  lg: { inline: "hidden lg:block", menu: "lg:hidden", name: "sr-only xl:not-sr-only" },
} as const

// The slim bar at the top of every page: the logo and name, the section links, the résumé and the
// theme toggle. Below a breakpoint the links fold into a small menu. A case file passes its back
// links (`back`), which sit after the logo; with `backRow`, phones give them a row of their own
// (two links do not fit beside the logo there). On the home page it sticks to the top of the window
// (`sticky`): the sections snap in under it.
const TopBar: React.FC<{ back?: React.ReactNode; backRow?: boolean; sticky?: boolean }> = ({ back, backRow, sticky }) => {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { pathname, hash } = useLocation()

  // A navigation closes the menu.
  useEffect(() => setOpen(false), [pathname, hash])

  // While it is open, <html data-menu-open>: the floating Back to the top button hides (index.css);
  // and the page holds still behind it (Lenis stopped, utils/smoothScroll.ts).
  useEffect(() => {
    document.documentElement.toggleAttribute("data-menu-open", open)
    if (open) lockScroll("menu")
    return () => {
      document.documentElement.removeAttribute("data-menu-open")
      unlockScroll("menu")
    }
  }, [open])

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

  // Its height (the open menu aside), as --topbar-h on <html>: the hero, the pinned journey and the
  // terminus fill the window below it, and the glides (utils/glide.ts) stop under it.
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = bar.current
    if (!el || typeof ResizeObserver === "undefined") return
    const root = document.documentElement
    const observer = new ResizeObserver(() => root.style.setProperty("--topbar-h", `${el.offsetHeight + 1}px`))
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--topbar-h")
    }
  }, [])

  // A link in the menu closes it at once, before the link measures where to scroll: the open menu
  // pushes the page down by its height, and the glide would otherwise end that much too far.
  const close = () => flushSync(() => setOpen(false))
  const fold = FOLD[back ? "lg" : "md"]

  return (
    <header data-topbar="" className={`border-b border-rule bg-bg ${sticky ? "sticky top-0 z-50" : ""}`}>
      <div ref={bar} className={`${PAGE} flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 sm:gap-x-4 md:py-4`}>
        <SectionLink id="top" className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-sm text-ink no-underline">
          <Logo label={`${site.name} — home`} className="h-8 sm:h-9" />
          {/* The logo names the link; the name beside it is for the eye. Hidden where room is short. */}
          <span aria-hidden="true" className={`text-[15px] font-bold sm:text-[17px] sm:[font-stretch:118%] ${fold.name}`}>
            {site.name}
          </span>
        </SectionLink>
        {/* Takes the room between the logo and the controls, so they stay on the right. */}
        <div className={`flex min-w-0 flex-1 items-center ${backRow ? "max-sm:order-last max-sm:basis-full" : ""}`}>{back}</div>

        <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
          {/* One "Main" nav is shown at a time: this one from the fold up, the menu below it. */}
          <nav aria-label="Main" className={fold.inline}>
            <NavLinks className="flex items-center" />
          </nav>
          <ThemeToggle />
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((o) => !o)}
            className={`inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-rule px-3.5 text-sm text-ink hover:border-ink ${fold.menu}`}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {/* The small-screen menu. Hidden (not just invisible) when closed, so it is out of the tab order. */}
      <nav id={menuId} aria-label="Main" hidden={!open} className={`border-t border-rule ${fold.menu}`}>
        {/* The links' own padding lines their text up with the page edge. */}
        <NavLinks onNavigate={close} className={`${PAGE} flex flex-col py-2`} itemClass="-mx-3 w-[calc(100%+1.5rem)]" />
      </nav>
    </header>
  )
}

export default TopBar
