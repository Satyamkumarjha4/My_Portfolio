import { useCallback, useEffect, useLayoutEffect, useState } from "react"
import { applyTheme, initialTheme, storeTheme, storedTheme, systemThemeQuery, type Theme } from "./theme"

// The current theme and a toggle. Until someone picks a theme, the page follows the system
// setting, also when it changes while the page is open.
export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  useLayoutEffect(() => applyTheme(theme), [theme])

  useEffect(() => {
    const query = systemThemeQuery()
    if (!query) return
    const onChange = (e: MediaQueryListEvent) => {
      if (!storedTheme()) setTheme(e.matches ? "dark" : "light")
    }
    query.addEventListener("change", onChange)
    return () => query.removeEventListener("change", onChange)
  }, [])

  const toggle = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark"
    storeTheme(next)
    setTheme(next)
  }, [theme])

  return { theme, toggle }
}
