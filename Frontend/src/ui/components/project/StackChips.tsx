import type React from "react"
import { useState } from "react"

interface Props {
  items: readonly string[]
  // Chips shown before the "+N more" button.
  limit?: number
  label?: string
}

export const StackChips: React.FC<Props> = ({ items, limit = 8, label = "Tech stack" }) => {
  const [expanded, setExpanded] = useState(false)
  if (items.length === 0) return null
  const shown = expanded ? items : items.slice(0, limit)
  const hidden = items.length - shown.length
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {shown.map((tech) => (
        <li key={tech} className="rounded-md bg-gray-700 px-3 py-1 text-sm font-medium text-gray-200">
          {tech}
        </li>
      ))}
      {(hidden > 0 || (expanded && items.length > limit)) && (
        <li>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="rounded-md border border-gray-600 px-3 py-1 text-sm text-gray-300 hover:bg-gray-700"
          >
            {expanded ? "Show fewer" : `+${hidden} more`}
          </button>
        </li>
      )}
    </ul>
  )
}
