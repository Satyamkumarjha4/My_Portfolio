import type React from "react"
import type { Field, FileLink } from "../../../content/files"
import { safeUrl } from "../../utils/safeUrl"

// The small pieces the sheets of a case file share. Everything here sits on the paper, so it uses
// the paper's colours (text-file-ink, text-file-muted), the same in both themes.

export const Label: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <h3 className={`mb-2.5 font-mono text-xs font-medium tracking-[0.06em] text-file-muted ${className}`}>{children}</h3>
)

export const Bullets: React.FC<{ items: readonly string[] }> = ({ items }) => (
  <ul className="m-0 flex max-w-[64ch] list-disc flex-col gap-2 pl-[18px] text-base leading-[1.55]">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
)

export const Chips: React.FC<{ items: readonly string[]; small?: boolean; label?: string }> = ({ items, small, label }) => (
  <ul aria-label={label} className={`m-0 flex list-none flex-wrap gap-2 p-0 ${small ? "max-w-[520px]" : ""}`}>
    {items.map((x) => (
      <li key={x} className={`border border-file-ink font-mono ${small ? "px-[9px] py-[5px] text-xs" : "px-2.5 py-1.5 text-[13px]"}`}>
        {x}
      </li>
    ))}
  </ul>
)

// Archivo has no "↗", so labels that end with it get a drawn arrow instead.
export const External: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className="ml-1 inline-block size-[0.8em] align-[-0.05em]">
    <path d="M5 11 11 5M6 5h5v5" />
  </svg>
)
const plainLabel = (label: string): string => label.replace(/\s*↗\s*$/, "")

// A link that leaves the site: a new tab, said out loud for screen readers.
export const OutLink: React.FC<{ href: string; children: React.ReactNode; className?: string }> = ({ href, children, className = "" }) => (
  <a href={safeUrl(href)} target="_blank" rel="noopener noreferrer" className={`text-file-ink underline underline-offset-2 ${className}`}>
    {children}
    <External />
    <span className="sr-only"> (opens in a new tab)</span>
  </a>
)

// Links, and lines shown with them that go nowhere (a data source's attribution) as plain text.
export const LinkList: React.FC<{ links: readonly FileLink[]; empty?: string; className?: string }> = ({ links, empty, className = "" }) => {
  if (links.length === 0 && !empty) return null
  return (
    <ul className={`m-0 flex list-disc flex-col gap-2.5 pl-[18px] text-base ${className}`}>
      {links.map((l) => (
        <li key={l.label}>{l.url ? <OutLink href={l.url}>{plainLabel(l.label)}</OutLink> : <span className="text-[15px] text-file-muted">{l.label}</span>}</li>
      ))}
      {links.length === 0 && <li className="text-file-muted">{empty}</li>}
    </ul>
  )
}

export const Facts: React.FC<{ facts: readonly Field[]; className?: string }> = ({ facts, className = "" }) =>
  facts.length === 0 ? null : (
    <dl className={`m-0 grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-3 text-[15px] ${className}`}>
      {facts.map((f) => (
        <div key={f.k} className="contents">
          <dt className="pt-[3px] font-mono text-[11px] text-file-muted">{f.k}</dt>
          <dd className="m-0">{f.v}</dd>
        </div>
      ))}
    </dl>
  )

// A vertical metro line: the stations in order on one accent-coloured line. The line and the
// rings are drawing; the names are the list.
export const Metro: React.FC<{ nodes: readonly string[]; label: string }> = ({ nodes, label }) => (
  <ol aria-label={label} className="m-0 list-none p-0">
    {nodes.map((name, i) => (
      <li key={`${i}-${name}`} className="relative flex min-h-[42px] items-center gap-3.5 pl-0.5">
        <span
          aria-hidden="true"
          className={`absolute left-[10px] w-1 bg-file-accent ${i === 0 ? "top-1/2" : "top-0"} ${i === nodes.length - 1 ? "bottom-1/2" : "bottom-0"}`}
        />
        <span aria-hidden="true" className="relative box-border size-5 flex-none rounded-full border-[5px] border-file-accent bg-file-paper" />
        <span className="text-[15px] leading-[1.3] font-semibold">{name}</span>
      </li>
    ))}
  </ol>
)

export const Note: React.FC<{ children?: React.ReactNode; className?: string }> = ({ children, className = "" }) =>
  children ? <p className={`max-w-[60ch] text-sm leading-normal text-file-muted ${className}`}>{children}</p> : null
