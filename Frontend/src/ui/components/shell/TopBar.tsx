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
  // and the page holds still behind it (Lenis stopped, utils/smoothScroll.ts). A layout effect, so a
  // link that closes the menu (flushSync) finds the page free to glide.
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-menu-open", open)
    if (open) lockScroll("menu")
    return () => {
      document.documentElement.removeAttribute("data-menu-open")
      unlockScroll("menu")
    }
  }, [open])

  // The blurred layer over the page starts where the bar ends (on a case file the bar scrolls with
  // the page, so it is measured when the menu opens).
  const header = useRef<HTMLElement>(null)
  const nav = useRef<HTMLElement>(null)
  const [below, setBelow] = useState(0)
  useLayoutEffect(() => {
    if (open) setBelow(Math.max(0, Math.round(header.current?.getBoundingClientRect().bottom ?? 0)))
  }, [open])

  // Open: focus goes to the first link and stays in the menu (its links and the button that closes
  // it) until it closes; then it goes back to that button (preventScroll: Chrome would otherwise
  // scroll the page to where the sticky bar sits in the flow). Escape closes it. A window widened past
  // the fold (the button gone) closes it too.
  useEffect(() => {
    if (!open) return
    const button = buttonRef.current
    const items = () => [button, ...(nav.current?.querySelectorAll<HTMLElement>("a[href], button") ?? [])].filter((el): el is HTMLElement => !!el)
    nav.current?.querySelector<HTMLElement>("a[href]")?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false)
        button?.focus({ preventScroll: true })
        return
      }
      if (e.key !== "Tab") return
      const els = items()
      const at = els.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      const next = at === -1 ? (e.shiftKey ? els.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + els.length) % els.length
      els[next]?.focus({ preventScroll: true })
    }
    const onResize = () => {
      if (button && !button.checkVisibility()) setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("resize", onResize)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", onResize)
    }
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

  // A link in the menu closes it at once, before the link glides to its section: the page is
  // unlocked by then (the layout effect above).
  const close = () => flushSync(() => setOpen(false))
  // A click on the blurred page: closed, and focus back on the button.
  const dismiss = () => {
    setOpen(false)
    buttonRef.current?.focus({ preventScroll: true })
  }
  const fold = FOLD[back ? "lg" : "md"]

  return (
    <header ref={header} data-topbar="" className={`border-b border-rule bg-bg ${sticky ? "sticky top-0 z-50" : open ? "relative z-50" : ""}`}>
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
          {/* The menu's button: three lines that turn into an X while it is open (index.css, "The
              menu's button"; at once with less motion). The same round 44px as the theme toggle. */}
          <button
            ref={buttonRef}
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls={menuId}
            data-open={open ? "" : undefined}
            onClick={() => setOpen((o) => !o)}
            className={`menu-toggle inline-flex size-11 items-center justify-center rounded-full border border-rule bg-card text-ink hover:border-ink ${fold.menu}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="size-5">
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          </button>
        </div>
      </div>
      {/* The small-screen menu, over the page (it pushes nothing down): a panel under the bar, and a
          blurred, dimmed layer over the rest of the page that closes it on a click (index.css,
          "The menu"). Hidden (not just invisible) when closed, so it is out of the tab order. */}
      {open && <div aria-hidden="true" data-menu-scrim="" onClick={dismiss} style={{ top: below }} className={`menu-scrim ${fold.menu}`} />}
      <nav ref={nav} id={menuId} aria-label="Main" hidden={!open} data-lenis-prevent="" className={`menu-panel border-y border-rule bg-bg ${fold.menu}`}>
        {/* The links' own padding lines their text up with the page edge. */}
        <NavLinks onNavigate={close} className={`${PAGE} flex flex-col py-2`} itemClass="-mx-3 w-[calc(100%+1.5rem)]" />
      </nav>
    </header>
  )
}

export default TopBar
