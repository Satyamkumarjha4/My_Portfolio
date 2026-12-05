import type React from "react"

// The ↗ of an external link. Drawn, because Archivo has no ↗ glyph.
const OutArrow: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 12 12" className="ml-1 inline size-[0.7em] align-baseline" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M3 9 9 3M4 3h5v5" />
  </svg>
)

export default OutArrow
