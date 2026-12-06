import type React from "react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { site } from "../../../config/site"
import { formatMonth } from "../../../content/derive"
import SectionLink from "../SectionLink"
import OutArrow from "../shell/OutArrow"
import { PAGE } from "../shell/page"

// How much of the photo has to show above the panel for the footer to sit behind the page.
const PHOTO_ROOM = 70

const NewTab: React.FC = () => <span className="sr-only"> (opens in a new tab)</span>

const Icon: React.FC<{ d: React.ReactNode }> = ({ d }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="shrink-0">
    {d}
  </svg>
)
const MAIL = (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </>
)
const LINKEDIN = (
  <>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
  </>
)
const GITHUB = (
  <>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="8" r="2.5" />
    <path d="M6 8.5v7M18 10.5c0 4-6 3-11 6" />
  </>
)

// "Copy" for the email address: "Copied" (and a note at the bottom of the screen) when it worked,
// a way out when the browser blocks the clipboard.
const CopyEmail: React.FC<{ onNote: (text: string) => void }> = ({ onNote }) => {
  const [label, setLabel] = useState("Copy")
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site.email)
      setLabel("Copied")
      onNote("Email copied")
    } catch {
      setLabel("Select it ↖")
      onNote("Copy is blocked here; select the address instead")
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setLabel("Copy"), 2000)
  }
  return (
    <button type="button" onClick={copy} aria-label={label === "Copy" ? "Copy email address" : label} className="tap term-copy">
      {label}
    </button>
  )
}

// When the photo should load: once the section before the footer (the toolkit) is within one
// screen of the window, or already above it (a link straight to #terminus). The footer is held at
// the bottom of the window behind the page from the start, so to the browser it is on screen and
// loading="lazy" would load the photo with the first screen. A link to the footer ("Contact me")
// starts it too, as its glide reaches the footer sooner than scrolling would. Without that
// section, or without IntersectionObserver, at once.
const useNearEnd = (): boolean => {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const before = document.getElementById("toolkit")
    if (!before || typeof IntersectionObserver !== "function") {
      setNear(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting || e.boundingClientRect.bottom < 0)) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: "0px 0px 100% 0px" },
    )
    io.observe(before)
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('a[href$="#terminus"]')) setNear(true)
    }
    document.addEventListener("click", onClick, true)
    return () => {
      io.disconnect()
      document.removeEventListener("click", onClick, true)
    }
  }, [])
  return near
}

// The end of the page, revealed from behind it (Home: the page lifts off it as it scrolls, the
// bottom row first). The colophon line, then a card with the photo and, at its bottom, a panel in
// the opposite contrast to the theme with the way to get in touch.
//
// The footer is one window tall under the top bar and held at the bottom of the window (data-pin)
// only when that leaves room for the photo above the panel: the panel is measured with the pin on,
// and the pin comes off when the photo would show less than PHOTO_ROOM. The styles are index.css
// ("The terminus"), as the panel's many sizes read better there.
const Terminus: React.FC<{ photos?: readonly string[] }> = ({ photos = __PHOTOS_PRESENT__ }) => {
  const t = site.terminus
  const hasPhoto = photos.includes(t.photo.src)
  const loadPhoto = useNearEnd()
  const footer = useRef<HTMLElement>(null)
  const [note, setNote] = useState("")
  const noteTimer = useRef(0)

  useLayoutEffect(() => {
    const el = footer.current
    if (!el) return
    const pin = () => {
      el.dataset.pin = ""
      const card = el.querySelector<HTMLElement>("[data-terminus-card]")
      const panel = el.querySelector<HTMLElement>("[data-terminus-panel]")
      if (!card || !panel || card.clientHeight < panel.offsetHeight + PHOTO_ROOM) delete el.dataset.pin
      // How much of the card shows above the panel, for the photo's height (index.css, .term-photo).
      if (card && panel) card.style.setProperty("--term-room", `${panel.offsetTop}px`)
    }
    pin()
    let timer = 0
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(pin, 150)
    }
    window.addEventListener("resize", onResize)
    void document.fonts?.ready.then(pin)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("resize", onResize)
    }
  }, [])
  useEffect(() => () => window.clearTimeout(noteTimer.current), [])

  const showNote = (text: string) => {
    setNote(text)
    window.clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => setNote(""), 2200)
  }

  return (
    <footer ref={footer} id="terminus" aria-labelledby="terminus-heading" data-terminus="" className="term">
      <div className={`${PAGE} term-wrap`}>
        <div className="term-colophon font-mono">
          <p>
            {site.footer.credit} · {site.footer.stack} · last updated {formatMonth(__BUILD_DATE__)}
          </p>
          <p>
            <a href={site.github.repoUrl} target="_blank" rel="noreferrer">
              Source
              <OutArrow />
              <NewTab />
            </a>
            {" · "}
            <SectionLink id="top">Back to the top ↑</SectionLink>
          </p>
        </div>

        <div data-terminus-card="" className="term-card" style={hasPhoto ? { background: t.photo.edge } : undefined}>
          {/* Until it loads, the card shows the photo's edge colour; the photo is placed absolutely, so nothing moves. */}
          {hasPhoto && loadPhoto && (
            <img
              src={t.photo.src}
              srcSet={photos.includes(t.photo.small) ? `${t.photo.small} 960w, ${t.photo.src} 1920w` : undefined}
              sizes="(min-width: 1200px) 1200px, 100vw"
              alt={t.photo.alt}
              width={t.photo.width}
              height={t.photo.height}
              decoding="async"
              style={{ objectPosition: t.photo.position }}
              className="term-photo absolute inset-x-0 top-0 w-full object-cover"
            />
          )}
          {/* A soft dark gradient at the bottom, so the photo never fights the panel. */}
          <span aria-hidden="true" className="term-shade" />
          {/* Black over the whole card while it is covered, clearing as it is uncovered (useTerminusReveal). */}
          <span aria-hidden="true" data-terminus-dim="" className="term-dim" />

          {/* The panel's colours: --t-* in index.css. */}
          <div data-terminus-panel="" className="term-panel">
            <div className="term-left">
              <p className="term-label font-mono">{t.label}</p>
              <h2 id="terminus-heading" tabIndex={-1} data-section-heading className="term-headline">
                {t.headline}
              </h2>
              <p className="term-line">{t.line}</p>
              <div className="term-buttons">
                <a href={`mailto:${site.email}`} className="term-btn term-btn-primary group">
                  {t.emailLabel}
                  <b aria-hidden="true">→</b>
                </a>
                {/* Under 400px wide the short label shows (index.css); the name is always the full one. */}
                <a href={site.resumeUrl} target="_blank" rel="noreferrer" aria-label={`${t.resumeLabel} (opens in a new tab)`} className="term-btn term-btn-ghost">
                  <span className="term-resume-long">{t.resumeLabel}</span>
                  <span className="term-resume-short">{t.resumeShortLabel}</span>
                  <OutArrow />
                </a>
              </div>
            </div>

            <div className="term-right">
              <h3 className="term-work">{t.workOnTitle}</h3>
              <ul className="term-points">
                {t.workOn.map((item) => (
                  <li key={item}>
                    <i aria-hidden="true">✓</i>
                    {item}
                  </li>
                ))}
              </ul>
              <ul aria-label="Contact" className="term-tiles">
                <li className="term-tile">
                  <Icon d={MAIL} />
                  <span>
                    <small className="font-mono">EMAIL</small>
                    <a href={`mailto:${site.email}`}>{site.email}</a>
                  </span>
                  <CopyEmail onNote={showNote} />
                </li>
                <li>
                  <a href={site.linkedin.url} target="_blank" rel="noreferrer" className="term-tile">
                    <Icon d={LINKEDIN} />
                    <span>
                      <small className="font-mono">LINKEDIN</small>
                      <strong>
                        {site.linkedin.handle} <span aria-hidden="true">↗</span>
                      </strong>
                    </span>
                    <NewTab />
                  </a>
                </li>
                <li>
                  <a href={site.github.url} target="_blank" rel="noreferrer" className="term-tile">
                    <Icon d={GITHUB} />
                    <span>
                      <small className="font-mono">GITHUB</small>
                      <strong>
                        {site.github.handle} <span aria-hidden="true">↗</span>
                      </strong>
                    </span>
                    <NewTab />
                  </a>
                </li>
              </ul>
              <p className="term-city font-mono">{site.location}</p>
            </div>
          </div>
        </div>
      </div>
      {/* The note after Copy. A status, so it is read out too. */}
      <div role="status" className={`term-toast ${note ? "term-toast-on" : ""}`}>
        {note}
      </div>
    </footer>
  )
}

export default Terminus
