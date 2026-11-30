import type React from "react"

export interface Chip {
  id: string
  label: string
  count: number
  icon?: React.ReactNode
}

interface Props {
  // Names the group for screen readers, e.g. "Filter the timeline".
  label: string
  chips: readonly Chip[]
  value: string
  onChange: (id: string) => void
  // Spoken (politely) after each change, e.g. "Showing 4 hackathons". Not shown on screen.
  status?: string
  // The chip that clears the filter; it is always shown, whatever its count.
  allId?: string
  className?: string
}

// A row of toggle buttons that filter a list. Chips with nothing behind them are not shown.
// Pressing the chip that is already on goes back to "all".
export const FilterChips: React.FC<Props> = ({ label, chips, value, onChange, status, allId = "all", className = "" }) => (
  <div className={className}>
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-center gap-2">
      {chips
        .filter((chip) => chip.id === allId || chip.count > 0)
        .map((chip) => {
          const pressed = chip.id === value
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => onChange(pressed && chip.id !== allId ? allId : chip.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 ${
                pressed
                  ? "border-indigo-400 bg-indigo-500/20 text-white"
                  : "border-gray-600 bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white"
              }`}
            >
              {chip.icon}
              {chip.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${pressed ? "bg-indigo-400/30 text-white" : "bg-gray-700 text-gray-300"}`}
              >
                {chip.count}
              </span>
            </button>
          )
        })}
    </div>
    <p role="status" aria-live="polite" className="sr-only">
      {status}
    </p>
  </div>
)

export default FilterChips
