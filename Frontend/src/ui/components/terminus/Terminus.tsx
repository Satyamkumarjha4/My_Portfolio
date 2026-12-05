import type React from "react"
import { useEffect, useRef, useState } from "react"
import { site } from "../../../config/site"
import { formatMonth } from "../../../content/derive"
import SectionLink from "../SectionLink"
import OutArrow from "../shell/OutArrow"
import { PAGE } from "../shell/page"

// The four lines of the line running into the terminus ring: the card's background when the photo's
// file is missing. Decoration (the panel says everything), in the palette's colours.
const Motif: React.FC = () => (
  // The band of the board's drawing with the lines in it; narrow cards keep its right end, where the
  // lines meet.
  <svg aria-hidden="true" viewBox="0 60 1152 300" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 size-full" fill="none" strokeLinecap="round" strokeWidth="10">
    <path d="M-20 120 H700 Q760 120 760 180 V250" className="stroke-edu" />
    <path d="M-20 175 H640 Q700 175 700 235 V250 Q700 262 712 262 H760" className="stroke-work" />
    <path d="M-20 230 H560 Q620 230 640 250 L740 262" className="stroke-proj" />
    <path d="M-20 290 H520 Q580 290 640 276 L748 262" className="stroke-main" />
    <circle cx="800" cy="262" r="46" strokeWidth="14" className="fill-bg stroke-main" />
  </svg>
)

const Check: React.FC = () => (
  <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--t-ink)] text-[var(--t-bg)]">
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2.5 6.2 2.3 2.3 4.7-5" />
    </svg>
  </span>
)

// The tiles' icons, drawn (no icon font), in the panel's ink.
const ICON: Record<"mail" | "linkedin" | "github", React.ReactNode> = {
  mail: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
    </svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-5">
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  ),
  github: (
    <svg viewBox="0 0 16 16" fill="currentColor" className="size-5">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  ),
}

const IconBox: React.FC<{ icon: keyof typeof ICON }> = ({ icon }) => (
  <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--t-ink)] text-[var(--t-bg)]">
    {ICON[icon]}
  </span>
)

const tile = "flex min-h-16 items-center gap-3.5 rounded-xl border border-[var(--t-ghost-edge)] bg-[var(--t-ghost)] px-3.5 py-3 text-[var(--t-ink)]"
const tileLabel = "block text-[13px] text-[var(--t-muted)]"
const tileValue = "block truncate font-mono text-[14px] sm:text-[15px]"
const button = "inline-flex h-12 items-center justify-center rounded-xl text-[15px] font-semibold no-underline max-sm:w-full"

// Copies the address. The button says "Copied" for a moment, and the live region says it for
// screen readers. Where the clipboard is out of reach (an old browser, a denied permission), it
// says so; the address is on screen to copy by hand.
const CopyEmail: React.FC = () => {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async () => {
    let ok = false
    try {
      await navigator.clipboard.writeText(site.email)
      ok = true
    } catch {
      ok = false
    }
    setState(ok ? "copied" : "failed")
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState("idle"), 2500)
  }
  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="ml-auto inline-flex h-11 shrink-0 items-center rounded-lg max-sm:ml-[54px] border border-[var(--t-ghost-edge)] px-3 text-[13px] font-semibold text-[var(--t-ink)] hover:border-[var(--t-ink)]"
      >
        {state === "copied" ? "Copied" : "Copy email"}
      </button>
      <span role="status" className="sr-only">
        {state === "copied" ? "Email address copied." : state === "failed" ? "Could not copy. The address is shown next to the button." : ""}
      </span>
    </>
  )
}

const external = (
  <>
    <OutArrow />
    <span className="sr-only"> (opens in a new tab)</span>
  </>
)

// The end of the page: a card with the terminus photo (site.terminus.photo; the line's drawing if
// its file is missing) behind it, and a panel in the opposite contrast to the theme (dark on the
// light theme, light on the dark one) with the way to get in touch: the pitch, what I work on, the
// two actions, and three large contact tiles. Then the page's footer line.
//
// From md up the panel is inset over the bottom of the photo; on phones it sits below it.
const Terminus: React.FC<{ photos?: readonly string[] }> = ({ photos = __PHOTOS_PRESENT__ }) => {
  const t = site.terminus
  const photo = photos.includes(t.photo.src) ? t.photo : null

  return (
    <footer id="terminus" data-terminus="" aria-labelledby="terminus-heading" className="bg-bg">
      <div className={`${PAGE} pt-4 pb-8`}>
        <div className="relative flex flex-col overflow-hidden rounded-[22px] border border-rule bg-card">
          <div className="relative h-[200px] shrink-0 sm:h-[260px] md:absolute md:inset-0 md:h-auto">
            {photo ? (
              <>
                <img
                  src={photos.includes(photo.small) ? photo.small : photo.src}
                  srcSet={photos.includes(photo.small) ? `${photo.small} 1200w, ${photo.src} 2400w` : undefined}
                  sizes="(min-width: 1200px) 1200px, 100vw"
                  alt=""
                  decoding="async"
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover"
                />
                {/* A little darker, so the photo stays quiet behind the panel. */}
                <span aria-hidden="true" className="absolute inset-0 bg-black/25" />
              </>
            ) : (
              <Motif />
            )}
          </div>

          {/* The panel's colours: --t-* in index.css ("The terminus panel"). */}
          <div data-terminus-panel="" className="relative bg-[var(--t-bg)] px-5 py-7 text-[var(--t-ink)] sm:px-10 sm:py-9 md:m-4 md:mt-[200px] md:rounded-2xl">
            <div className="flex flex-wrap items-start gap-x-12 gap-y-7">
              <div className="min-w-0 flex-[999_1_440px]">
                <p className="font-mono text-xs tracking-[0.08em] text-[var(--t-muted)] uppercase">{t.label}</p>
                <h2
                  id="terminus-heading"
                  tabIndex={-1}
                  data-section-heading
                  className="mt-3 max-w-[12ch] text-[clamp(36px,4.6vw,58px)] leading-[0.98] font-extrabold tracking-[-0.015em] text-balance uppercase [font-stretch:118%] focus:outline-none"
                >
                  {t.headline}
                </h2>
                <p className="mt-4 max-w-[52ch] text-[17px] leading-normal text-[var(--t-muted)]">{t.line}</p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <a href={`mailto:${site.email}`} className={`group ${button} gap-3 bg-[var(--t-btn)] pr-1.5 pl-[18px] text-[var(--t-btn-ink)]`}>
                    {t.emailLabel}
                    <span aria-hidden="true" className="inline-flex size-9 items-center justify-center rounded-[9px] bg-[var(--t-accent)] text-lg text-[var(--t-accent-ink)]">
                      <span className="transition-[translate] duration-180 ease-[ease] motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1">→</span>
                    </span>
                  </a>
                  <a
                    href={site.resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`${button} border border-[var(--t-ghost-edge)] bg-[var(--t-ghost)] px-[18px] text-[var(--t-ink)] hover:border-[var(--t-ink)]`}
                  >
                    {t.resumeLabel}
                    {external}
                  </a>
                </div>
              </div>

              <div className="min-w-0 flex-[1_1_280px]">
                <h3 className="text-sm font-normal text-[var(--t-muted)]">{t.workOnTitle}</h3>
                <ul className="mt-3 flex list-none flex-col gap-2.5 p-0">
                  {t.workOn.map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[15px]">
                      <Check />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* The contact tiles: large, each with its icon. No phone number, on purpose. */}
            <ul aria-label="Contact" className="mt-8 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr]">
              {/* Where the tile is narrow, the button goes under the address rather than cut it short. */}
              <li className={`${tile} flex-wrap sm:col-span-2 lg:col-span-1`}>
                <IconBox icon="mail" />
                <span className="min-w-[190px] flex-1">
                  <span className={tileLabel}>Email</span>
                  <a href={`mailto:${site.email}`} className={`${tileValue} text-[var(--t-ink)] no-underline hover:underline hover:underline-offset-4`}>
                    {site.email}
                  </a>
                </span>
                <CopyEmail />
              </li>
              <li>
                <a href={site.linkedin.url} target="_blank" rel="noreferrer" className={`${tile} no-underline hover:border-[var(--t-ink)]`}>
                  <IconBox icon="linkedin" />
                  <span className="min-w-0">
                    <span className={tileLabel}>LinkedIn</span>
                    <span className={tileValue}>
                      {site.linkedin.handle}
                      {external}
                    </span>
                  </span>
                </a>
              </li>
              <li>
                <a href={site.github.url} target="_blank" rel="noreferrer" className={`${tile} no-underline hover:border-[var(--t-ink)]`}>
                  <IconBox icon="github" />
                  <span className="min-w-0">
                    <span className={tileLabel}>GitHub</span>
                    <span className={tileValue}>
                      {site.github.handle}
                      {external}
                    </span>
                  </span>
                </a>
              </li>
            </ul>
            <p className="mt-3 font-mono text-xs text-[var(--t-muted)]">{site.location}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-[22px] font-mono text-xs text-muted">
          <p>
            {site.footer.credit} · {site.footer.stack} · last updated {formatMonth(site.asOf)}
          </p>
          <p className="flex gap-4">
            <a href={site.github.repoUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center rounded-sm text-muted no-underline hover:text-ink hover:underline">
              Source
              {external}
            </a>
            <SectionLink id="top" className="inline-flex min-h-6 items-center rounded-sm text-muted no-underline hover:text-ink hover:underline">
              Back to the top ↑
            </SectionLink>
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Terminus
