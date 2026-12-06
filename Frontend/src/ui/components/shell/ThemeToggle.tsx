import type React from "react"
import { useTheme } from "../../theme/useTheme"

// Sun and moon, drawn inline (no icon font). The button shows the theme it switches to.
const Sun: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="size-5">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
  </svg>
)
const Moon: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="size-5">
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </svg>
)

// A 44px icon button. Its name says what it does; the icon is the theme it switches to.
const ThemeToggle: React.FC = () => {
  const { theme, toggle } = useTheme()
  const target = theme === "dark" ? "light" : "dark"
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${target} theme`}
      className="inline-flex size-11 items-center justify-center rounded-full border border-rule bg-card text-ink hover:border-ink"
    >
      {target === "dark" ? <Moon /> : <Sun />}
    </button>
  )
}

export default ThemeToggle
