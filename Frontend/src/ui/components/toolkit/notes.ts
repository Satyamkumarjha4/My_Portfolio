import type { LineCategory } from "../../../content/line"
import { CATEGORY_LABEL } from "../line/query"

// The words of the toolkit's results (Results.tsx).

export const stops = (n: number) => `${n} stop${n === 1 ? "" : "s"}`

// The words of the note under the chips, e.g. "In projects · everything · 9 shown, newest first".
export const resultsNote = (only: readonly LineCategory[], everything: boolean, shown: number): string =>
  `${only.length ? `In ${only.map((c) => CATEGORY_LABEL[c].toLowerCase()).join(" + ")} · ` : ""}${everything ? "everything" : "highlights"} · ${shown} shown, newest first`

// What an empty list says.
export const emptyNote = (skill: string, only: readonly LineCategory[], everything: boolean, inCategories: number): string => {
  const what = only.length ? `Nothing here uses ${skill}${everything ? "" : " among the highlights"}.` : `None of the highlights use ${skill}.`
  return `${what} ${everything ? "Pick another filter." : `Switch to Everything to see all ${inCategories}.`}`
}
