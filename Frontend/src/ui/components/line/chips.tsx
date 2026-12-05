import type React from "react"
import { SWATCH, type Swatch } from "./chipStyle"

// A chip's swatch (chipStyle.ts): a short piece of line, or a stop mark.
export const SwatchMark: React.FC<{ kind: Swatch; on?: boolean }> = ({ kind, on }) => (
  <span aria-hidden="true" className={`inline-block shrink-0 ${SWATCH[kind]} ${on ? "border-current! bg-transparent!" : ""}`} />
)
