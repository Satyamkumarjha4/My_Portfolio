import type React from "react"

// The first thing a keyboard reaches on every page; invisible until focused.
const SkipLink: React.FC = () => (
  <a
    href="#main-content"
    className="sr-only rounded-full bg-ink px-5 py-3 text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
  >
    Skip to content
  </a>
)

export default SkipLink
