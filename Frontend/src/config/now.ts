// "Now" on the line and its file (/file/now): the status line, the month the content is true as of
// ("YYYY-MM": where "Now" sits on the line, and the date of the Now file; every visitor sees the same
// line, whatever their clock says) and the Now stop's words. They live in src/content/site.json, which
// the admin edits; the build reads this file too (scripts/postbuild.mjs builds every case file), so it
// reads no environment and imports only that file.
import siteContent from "../content/site.json" with { type: "json" }

const [content] = siteContent

export const statusLine: string = content.statusLine
export const asOf: string = content.asOf
export const now = content.now
