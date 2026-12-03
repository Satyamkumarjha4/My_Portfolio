// Light or dark. The first visit follows the system setting (prefers-color-scheme); choosing a
// theme with the toggle is remembered in localStorage. The inline script in index.html applies
// the same rule before the first paint, so the page never flashes the wrong theme; keep the two
// in step (src/ui/theme/theme.test.ts checks the script).

export type Theme = "light" | "dark"

export const THEME_STORAGE_KEY = "theme"
export const DARK_CLASS = "dark"

const DARK_QUERY = "(prefers-color-scheme: dark)"

// Storage can be blocked (private modes, strict settings); then the choice lasts for the visit.
export const storedTheme = (): Theme | null => {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return value === "light" || value === "dark" ? value : null
  } catch {
    return null
  }
}

export const storeTheme = (theme: Theme): void => {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    /* storage blocked */
  }
}

export const systemThemeQuery = (): MediaQueryList | null =>
  typeof window.matchMedia === "function" ? window.matchMedia(DARK_QUERY) : null

export const systemTheme = (): Theme => (systemThemeQuery()?.matches ? "dark" : "light")

export const initialTheme = (): Theme => storedTheme() ?? systemTheme()

// Sets the class the palette's dark variables hang on, and the browser UI colour to the page's.
export const applyTheme = (theme: Theme): void => {
  const root = document.documentElement
  root.classList.toggle(DARK_CLASS, theme === "dark")
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim()
  if (meta && bg) meta.content = bg
}
