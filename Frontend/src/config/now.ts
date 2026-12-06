// "Now" on the line and its file (/file/now). The build reads this file too (scripts/postbuild.mjs
// builds every case file), so it imports nothing and reads no environment; site.ts re-exports it.

export const statusLine = "Now · B.Tech final year"

// The month the content is true as of ("YYYY-MM"): where "Now" sits on the line, and the date of
// the Now file. Every visitor sees the same line, whatever their clock says. Move it on when the
// content is updated; future stops (ION) stay above Now until it passes them.
export const asOf = "2026-12"

// The "Now" stop of the line; its title is `statusLine`.
export const now = {
  tagline: "B.Tech final year.",
  overview: "In the final year of the B.Tech at MAIT, Delhi.",
  facts: [{ k: "studying", v: "B.Tech CSE, final year" }],
}
