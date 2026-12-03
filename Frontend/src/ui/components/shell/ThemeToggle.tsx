import type React from "react"
import { useTheme } from "../../theme/useTheme"

// Shows the theme it switches to ("Dark" in the light theme), as in the prototype.
const ThemeToggle: React.FC = () => {
  const { theme, toggle } = useTheme()
  const target = theme === "dark" ? "Light" : "Dark"
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${target} theme`}
      className="inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-rule bg-card px-3.5 text-sm text-ink hover:border-ink"
    >
      {target}
    </button>
  )
}

export default ThemeToggle
