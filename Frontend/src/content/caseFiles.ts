import type { Project } from "./schema"

type Dated = Pick<Project, "tier" | "period">

// The case file the hero opens: the Major project that started most recently. Months compare as
// text ("2026-09" > "2026-06"). A tie goes to the project listed first; one without a period
// never wins.
export const latestCaseFile = <P extends Dated>(projects: readonly P[]): P | undefined => {
  let latest: P | undefined
  for (const p of projects) {
    if (p.tier !== "major" || !p.period) continue
    if (!latest || p.period.start > latest.period!.start) latest = p
  }
  return latest
}
