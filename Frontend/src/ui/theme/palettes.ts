// The colours of the site, from the v3 prototype (docs/v3/Main.dc.html, PAL and filePal).
//
// Three palette families are defined; ACTIVE_PALETTE picks the one the site uses. The chosen
// family becomes CSS custom properties (--bg, --ink, …) on :root and :root.dark, written into
// index.html at build time (vite.config.ts, paletteCss below), and index.css maps them onto
// Tailwind colours (bg-bg, text-ink, border-rule, …). Changing the constant is the whole switch.
//
// This file is read by vite.config.ts as well as by the app, so it imports nothing.

export interface Palette {
  bg: string
  card: string
  ink: string
  muted: string
  rule: string
  // Line colours, one per kind of stop on the line (used from stage 2).
  main: string
  edu: string
  work: string
  proj: string
  hack: string
  cert: string
  paper: string
  fill: string
  // Keyboard focus ring. Not in the prototype's PAL (it uses one blue for both themes).
  focus: string
}

export interface PaletteFamily {
  light: Palette
  dark: Palette
}

export const PALETTES = {
  'Ink + one accent': {
    light: {
      bg: '#F2F0EB', card: '#FAF9F6', ink: '#141414', muted: '#5A5852', rule: '#D6D3CB',
      main: '#141414', edu: '#8A867E', work: '#141414', proj: '#2D4BFF', hack: '#141414', cert: '#6B6962', paper: '#141414', fill: '#F2F0EB',
      focus: '#2F6FEB',
    },
    dark: {
      bg: '#0F0F10', card: '#18181A', ink: '#EDEBE6', muted: '#A3A09A', rule: '#2C2C2F',
      main: '#EDEBE6', edu: '#8C8984', work: '#EDEBE6', proj: '#8096FF', hack: '#EDEBE6', cert: '#A3A09A', paper: '#EDEBE6', fill: '#0F0F10',
      focus: '#7AA2FF',
    },
  },
  Signal: {
    light: {
      bg: '#F7F7F5', card: '#FFFFFF', ink: '#111111', muted: '#555555', rule: '#DDDDDD',
      main: '#111111', edu: '#0057B8', work: '#C98A00', proj: '#D7192D', hack: '#111111', cert: '#0057B8', paper: '#D7192D', fill: '#F7F7F5',
      focus: '#2F6FEB',
    },
    dark: {
      bg: '#101010', card: '#1A1A1A', ink: '#F0F0F0', muted: '#A8A8A8', rule: '#303030',
      main: '#F0F0F0', edu: '#4C9BFF', work: '#FFC23D', proj: '#FF5A5F', hack: '#F0F0F0', cert: '#4C9BFF', paper: '#FF5A5F', fill: '#101010',
      focus: '#7AA2FF',
    },
  },
  'Night line': {
    light: {
      bg: '#EEF0F5', card: '#FFFFFF', ink: '#0B1020', muted: '#4D566B', rule: '#D2D7E3',
      main: '#0B1020', edu: '#007A8A', work: '#C2185B', proj: '#B36B00', hack: '#0B1020', cert: '#007A8A', paper: '#B36B00', fill: '#EEF0F5',
      focus: '#2F6FEB',
    },
    dark: {
      bg: '#0B1020', card: '#121A30', ink: '#E8ECF5', muted: '#9AA3B8', rule: '#263150',
      main: '#E8ECF5', edu: '#35C4D8', work: '#FF7A9A', proj: '#FFB020', hack: '#E8ECF5', cert: '#35C4D8', paper: '#FFB020', fill: '#0B1020',
      focus: '#7AA2FF',
    },
  },
} as const satisfies Record<string, PaletteFamily>

export type PaletteName = keyof typeof PALETTES

// The one switch.
export const ACTIVE_PALETTE: PaletteName = 'Ink + one accent'

// The case-file folders and paper (stage 3). The paper is the same in both themes; only the
// folder darkens. `accent` follows the active family's project colour, as in the prototype.
export interface FilePalette {
  ink: string
  muted: string
  accent: string
  folder: string
  folderEdge: string
  paper: string
  paperBack: string
  paperEdge: string
  margin: string
  clip: string
  stamp: string
  photo: string
  tabOff: string
}

export const filePalette = (family: PaletteFamily, dark: boolean): FilePalette => ({
  ink: '#141414',
  muted: '#5A5852',
  accent: family.light.proj,
  folder: dark ? '#5B4C33' : '#D7BE88',
  folderEdge: dark ? '#7A6747' : '#B39859',
  paper: '#FBF8F1',
  paperBack: '#EFE9DB',
  paperEdge: '#D9D1BE',
  margin: '#E7A9A0',
  clip: '#8A8F98',
  stamp: '#B42318',
  photo: '#FFFFFF',
  tabOff: '#E9DDBE',
})

// "folderEdge" → "--file-folder-edge"
const cssName = (prefix: string, key: string) => `--${prefix}${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`

const declarations = (vars: object, prefix = '') =>
  Object.entries(vars)
    .map(([k, v]) => `${cssName(prefix, k)}:${v};`)
    .join('')

// The CSS for the active palette: light on :root, dark on :root.dark (the class the theme script sets).
export const paletteCss = (name: PaletteName = ACTIVE_PALETTE): string => {
  const family = PALETTES[name]
  const light = declarations(family.light) + declarations(filePalette(family, false), 'file-')
  const dark = declarations(family.dark) + declarations(filePalette(family, true), 'file-')
  return `:root{color-scheme:light;${light}}:root.dark{color-scheme:dark;${dark}}`
}
