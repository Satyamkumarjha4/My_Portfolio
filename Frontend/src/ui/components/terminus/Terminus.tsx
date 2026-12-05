import type React from "react"
import { site } from "../../../config/site"
import { formatMonth } from "../../../content/derive"
import SectionLink from "../SectionLink"
import OutArrow from "../shell/OutArrow"
import { PAGE } from "../shell/page"

// The four lines of the line running into the terminus ring: the card's background when there is
// no photo. Decoration (the panel says everything), in the palette's colours.
const Motif: React.FC = () => (
  // The band of the board's drawing with the lines in it; narrow cards keep its right end, where the
  // lines meet.
  <svg aria-hidden="true" viewBox="0 60 1152 300" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 size-full" fill="none" strokeLinecap="round" strokeWidth="10">
    <path d="M-20 120 H700 Q760 120 760 180 V250" className="stroke-edu" />
    <path d="M-20 175 H640 Q700 175 700 235 V250 Q700 262 712 262 H760" className="stroke-work" />
    <path d="M-20 230 H560 Q620 230 640 250 L740 262" className="stroke-proj" />
    <path d="M-20 290 H520 Q580 290 640 276 L748 262" className="stroke-main" />
    <circle cx="800" cy="262" r="46" strokeWidth="14" className="fill-bg stroke-main" />
    <text x="870" y="252" className="fill-muted font-mono text-[15px]" stroke="none">
      TERMINUS
    </text>
    <text x="870" y="278" className="fill-muted font-mono text-[15px]" stroke="none">
      all lines end here
    </text>
  </svg>
)

const Check: React.FC = () => (
  <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--t-ink)] text-[var(--t-bg)]">
    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2.5 6.2 2.3 2.3 4.7-5" />
    </svg>
  </span>
)

const small = "inline-flex min-h-6 items-center rounded-sm text-[var(--t-ink)] no-underline hover:underline hover:underline-offset-4"
const button = "inline-flex h-12 items-center justify-center rounded-xl text-[15px] font-semibold no-underline max-sm:w-full"

// The end of the page: a card with a photo (the first of site.photos that exists) or the line's
// motif behind it, and a panel in the opposite contrast to the theme (dark on the light theme,
// light on the dark one) with the way to get in touch. Then the page's footer line.
const Terminus: React.FC<{ photos?: readonly string[] }> = ({ photos = __PHOTOS_PRESENT__ }) => {
  const photo = site.photos.find((p) => photos.includes(p))
  const t = site.terminus

  return (
    <footer id="terminus" aria-labelledby="terminus-heading" className={`${PAGE} pt-4 pb-8`}>
      <div className={`relative flex flex-col overflow-hidden rounded-[22px] border border-rule bg-card ${photo ? "md:min-h-[600px] md:justify-end" : ""}`}>
        {/* Above the panel on phones; behind it from md (the photo fills the card, the drawing its top). */}
        <div className={`relative h-[220px] shrink-0 sm:h-[280px] md:absolute md:inset-x-0 md:top-0 ${photo ? "md:bottom-0 md:h-auto" : "md:h-[300px]"}`}>
          {photo ? (
            <>
              <img src={photo} alt="" decoding="async" loading="lazy" className="absolute inset-0 size-full object-cover" />
              {/* A little darker, so the photo never fights the panel. */}
              <span aria-hidden="true" className="absolute inset-0 bg-black/20" />
            </>
          ) : (
            <Motif />
          )}
        </div>

        {/* The panel's colours: --t-* in index.css ("The terminus panel"). */}
        <div data-terminus-panel="" className={`relative flex flex-wrap items-end gap-x-12 gap-y-7 bg-[var(--t-bg)] px-5 py-7 text-[var(--t-ink)] sm:px-10 sm:py-9 md:m-4 md:rounded-2xl ${photo ? "" : "md:mt-[250px]"}`}>
          <div className="min-w-0 flex-[999_1_440px]">
            <p className="font-mono text-xs tracking-[0.08em] text-[var(--t-muted)] uppercase">{t.label}</p>
            <h2
              id="terminus-heading"
              tabIndex={-1}
              data-section-heading
              className="mt-3 max-w-[14ch] text-[clamp(36px,4.6vw,58px)] leading-[0.98] font-extrabold tracking-[-0.015em] uppercase [font-stretch:118%] focus:outline-none"
            >
              {t.headline}
            </h2>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-normal text-[var(--t-muted)]">{t.line}</p>
          </div>

          <div className="min-w-0 flex-[1_1_300px]">
            <h3 className="text-sm font-normal text-[var(--t-muted)]">{t.workOnTitle}</h3>
            <ul className="mt-3 flex list-none flex-col gap-2.5 p-0">
              {t.workOn.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-[15px]">
                  <Check />
                  {item}
                </li>
              ))}
            </ul>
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
                <OutArrow />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
            <ul className="mt-5 flex list-none flex-wrap gap-x-3.5 gap-y-1.5 p-0 font-mono text-xs text-[var(--t-muted)]">
              <li>
                <a href={`mailto:${site.email}`} className={small}>
                  {site.email}
                </a>
              </li>
              <li>
                <a href={site.github.url} target="_blank" rel="noreferrer" className={small}>
                  GitHub
                  <OutArrow />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li>
                <a href={site.linkedin.url} target="_blank" rel="noreferrer" className={small}>
                  LinkedIn
                  <OutArrow />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li className="inline-flex min-h-6 items-center">{site.location}</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-[22px] font-mono text-xs text-muted">
        <p>
          {site.footer.credit} · {site.footer.stack} · last updated {formatMonth(site.asOf)}
        </p>
        <p className="flex gap-4">
          <a href={site.github.repoUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center rounded-sm text-muted no-underline hover:text-ink hover:underline">
            Source
            <OutArrow />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <SectionLink id="top" className="inline-flex min-h-6 items-center rounded-sm text-muted no-underline hover:text-ink hover:underline">
            Back to the top ↑
          </SectionLink>
        </p>
      </div>
    </footer>
  )
}

export default Terminus
