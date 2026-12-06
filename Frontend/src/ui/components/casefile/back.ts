import type { To } from "react-router-dom"
import type { FileDoc } from "../../../content/files"
import { buildLine } from "../../../content/line"
import { lineRowId } from "../../../content/routes"
import { LINE_CONTENT } from "../line/data"
import { parseLineQuery } from "../line/query"

// Router state a page of the line's entries carries: the line's query when the visitor opened it
// from the line ("" for the unfiltered line), passed on from file to file.
export interface FromLine {
  lineSearch?: string
}

// Where "Back to my journey" goes: the line with the visitor's filters, scrolled to the file's row.
// With no filters to return to (the visitor came from elsewhere), the line in Highlights, or in
// Everything when that is where the row is. When the filters hide the row (the visitor moved on
// with "Next file"), the filters stay and the line opens at its top.
export const lineReturn = (doc: Pick<FileDoc, "lineRow" | "highlight">, lineSearch: string | undefined): To => {
  if (lineSearch === undefined) return { pathname: "/", search: doc.highlight ? "" : "?view=all", hash: `#${doc.lineRow}` }
  const query = parseLineQuery(lineSearch)
  const line = buildLine(LINE_CONTENT, { filter: query.show, skill: query.skill, detail: query.everything ? "everything" : "highlights" })
  const shown = line.rows.some((r) => (r.type === "stop" || r.type === "branch") && lineRowId(r.card) === doc.lineRow)
  return { pathname: "/", search: lineSearch, hash: shown ? `#${doc.lineRow}` : "#journey" }
}
