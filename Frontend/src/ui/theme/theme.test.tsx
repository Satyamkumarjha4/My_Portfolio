import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ThemeToggle from '../components/shell/ThemeToggle'
import { initialTheme, THEME_STORAGE_KEY } from './theme'
import { ACTIVE_PALETTE, PALETTES, paletteCss } from './palettes'

// The system setting, as matchMedia reports it; `change` lets a test flip it.
const mockSystem = (dark: boolean) => {
  const listeners = new Set<(e: MediaQueryListEvent) => void>()
  const query = {
    matches: dark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
  }
  vi.spyOn(window, 'matchMedia').mockImplementation(() => query as unknown as MediaQueryList)
  return {
    change: (nowDark: boolean) => {
      query.matches = nowDark
      for (const fn of listeners) fn({ matches: nowDark } as MediaQueryListEvent)
    },
  }
}

const isDark = () => document.documentElement.classList.contains('dark')
const toggle = () => screen.getByRole('button', { name: /^Switch to (dark|light) theme$/ })

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
})
afterEach(() => vi.restoreAllMocks())

describe('the theme toggle', () => {
  it('on a first visit follows the system setting', () => {
    mockSystem(true)
    render(<ThemeToggle />)
    expect(isDark()).toBe(true)
    expect(toggle()).toHaveAccessibleName('Switch to light theme')
    // An icon button: no text label, so its name is the aria-label alone.
    expect(toggle()).toHaveTextContent(/^$/)
    expect(toggle().querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('on a first visit with a light system it is light, and offers dark', () => {
    mockSystem(false)
    render(<ThemeToggle />)
    expect(isDark()).toBe(false)
    expect(toggle()).toHaveAccessibleName('Switch to dark theme')
  })

  it('switches the theme and remembers the choice for the next visit', async () => {
    mockSystem(false)
    const first = render(<ThemeToggle />)
    await userEvent.click(toggle())
    expect(isDark()).toBe(true)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    first.unmount()

    document.documentElement.className = ''
    render(<ThemeToggle />)
    expect(isDark()).toBe(true)
    await userEvent.click(toggle())
    expect(isDark()).toBe(false)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('a saved choice wins over the system setting, also when the system setting changes', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    const system = mockSystem(true)
    render(<ThemeToggle />)
    expect(isDark()).toBe(false)
    system.change(false)
    system.change(true)
    expect(isDark()).toBe(false)
  })

  it('without a saved choice it follows the system setting while the page is open', async () => {
    const system = mockSystem(false)
    render(<ThemeToggle />)
    await vi.waitFor(() => expect(isDark()).toBe(false))
    system.change(true)
    await vi.waitFor(() => expect(isDark()).toBe(true))
  })

  it('still works when storage is blocked', async () => {
    mockSystem(false)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(<ThemeToggle />)
    expect(isDark()).toBe(false)
    await userEvent.click(toggle())
    expect(isDark()).toBe(true)
  })
})

describe('the no-flash script in index.html', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../../../index.html'), 'utf8')
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])

  it('is the only inline script, and runs before the stylesheet and the app', () => {
    expect(scripts).toHaveLength(1)
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('<script type="module"'))
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('</head>'))
  })

  it.each([
    [null, false],
    [null, true],
    ['light', true],
    ['dark', false],
    ['nonsense', true],
  ] as const)('with saved %s and a dark system %s, it picks the same theme as the app', (saved, systemDark) => {
    if (saved) localStorage.setItem(THEME_STORAGE_KEY, saved)
    mockSystem(systemDark)
    new Function(scripts[0]!)()
    expect(isDark()).toBe(initialTheme() === 'dark')
  })

  it('uses the same storage key as the app', () => {
    expect(scripts[0]).toContain(`localStorage.getItem("${THEME_STORAGE_KEY}")`)
  })
})

describe('palettes', () => {
  it('the active palette is one of the three, with the prototype\'s "Ink + one accent" colours', () => {
    expect(Object.keys(PALETTES)).toEqual(['Ink + one accent', 'Signal', 'Night line'])
    expect(ACTIVE_PALETTE).toBe('Ink + one accent')
    expect(PALETTES[ACTIVE_PALETTE].light).toMatchObject({ bg: '#F2F0EB', ink: '#141414', proj: '#2D4BFF' })
    expect(PALETTES[ACTIVE_PALETTE].dark).toMatchObject({ bg: '#0F0F10', ink: '#EDEBE6', proj: '#8096FF' })
  })

  it('every palette defines the same colours in both themes', () => {
    const keys = Object.keys(PALETTES['Ink + one accent'].light).sort()
    for (const family of Object.values(PALETTES)) {
      expect(Object.keys(family.light).sort()).toEqual(keys)
      expect(Object.keys(family.dark).sort()).toEqual(keys)
    }
  })

  it('becomes CSS variables for light (:root) and dark (:root.dark), the case-file paper included', () => {
    const css = paletteCss()
    expect(css).toMatch(/^:root\{color-scheme:light;--bg:#F2F0EB;/)
    expect(css).toContain(':root.dark{color-scheme:dark;--bg:#0F0F10;')
    expect(css).toContain('--file-folder-edge:#B39859;')
    expect(css).toContain('--file-folder-edge:#7A6747;')
    expect(paletteCss('Signal')).toContain('--proj:#D7192D;')
  })
})
